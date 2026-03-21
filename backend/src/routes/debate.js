/**
 * Debate Routes
 * POST /api/debate/start
 * GET /api/debate/:id/stream (SSE)
 * GET /api/debate/:id
 * GET /api/debates
 * DELETE /api/debate/:id
 * POST /api/debate/:id/share
 */

const express = require('express');
const { query } = require('../db/postgres');
const { getRedis, KEYS, TTL } = require('../db/redis');
const { DebateOrchestrator } = require('../agents/orchestrator');
const { Encryption } = require('../utils/encryption');
const { requireAuth } = require('../middleware/auth');
const { validate, startDebateSchema } = require('../middleware/validate');
const { sanitizeBody } = require('../middleware/sanitize');
const { debateLimiter } = require('../middleware/rateLimiter');
const { NotFoundError, AuthorizationError } = require('../utils/errors');
const { logger } = require('../utils/logger');

const router = express.Router();
const encryption = new Encryption();

/**
 * POST /api/debate/start
 * Initialize and start a new debate
 */
router.post('/start',
  requireAuth,
  debateLimiter,
  sanitizeBody(['proposal']),
  validate(startDebateSchema),
  async (req, res, next) => {
    try {
      const { proposal, agentConfigs } = req.validatedBody;
      const userId = req.userId;

      // Initialize orchestrator
      const redis = await getRedis();
      const orchestrator = new DebateOrchestrator({ redis, encryption });

      // Initialize debate
      const debateId = await orchestrator.initializeDebate({
        userId,
        proposal,
        agentConfigs
      });

      logger.info('Debate started', { debateId, userId });

      res.status(201).json({
        debateId,
        status: 'pending',
        streamUrl: `/api/debate/${debateId}/stream`
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/debate/:id/stream
 * SSE stream of live debate
 */
router.get('/:id/stream', requireAuth, async (req, res, next) => {
  try {
    const { id: debateId } = req.params;
    const userId = req.userId;

    // Verify debate ownership
    const redis = await getRedis();
    const configData = await redis.get(KEYS.debateConfig(debateId));
    
    if (!configData) {
      throw new NotFoundError('Debate');
    }

    const config = JSON.parse(configData);
    if (config.userId !== userId) {
      throw new AuthorizationError();
    }

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
    res.flushHeaders();

    // Send function for SSE
    const sendEvent = (event, data) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Heartbeat to prevent proxy timeouts
    const heartbeat = setInterval(() => {
      res.write(':ping\n\n');
    }, 15000);

    // Clean up on client disconnect
    req.on('close', () => {
      clearInterval(heartbeat);
    });

    try {
      // Initialize orchestrator and run debate
      const orchestrator = new DebateOrchestrator({ redis, encryption });
      await orchestrator.runDebate(debateId, sendEvent);
    } catch (error) {
      logger.error('Debate stream error', { debateId, error: error.message });
      sendEvent('error', { message: 'Debate failed: ' + error.message });
    } finally {
      clearInterval(heartbeat);
      res.end();
    }
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/debate/:id
 * Get full debate + verdict
 */
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id: debateId } = req.params;
    const userId = req.userId;

    // Try Redis first (for active debates)
    const redis = await getRedis();
    const completeData = await redis.get(KEYS.debateComplete(debateId));

    if (completeData) {
      const debate = JSON.parse(completeData);
      if (debate.userId !== userId) {
        throw new AuthorizationError();
      }
      return res.json(debate);
    }

    // Fall back to database
    const result = await query(
      'SELECT * FROM debates WHERE id = $1 AND user_id = $2',
      [debateId, userId]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Debate');
    }

    const debate = result.rows[0];
    res.json({
      id: debate.id,
      userId: debate.user_id,
      proposal: debate.proposal,
      transcript: debate.transcript,
      verdict: debate.verdict,
      agentConfig: debate.agent_config,
      shareToken: debate.share_token,
      createdAt: debate.created_at
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/debates
 * Paginated debate history
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const userId = req.userId;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 50);
    const offset = (page - 1) * limit;

    // Search query
    const search = req.query.search?.trim();
    let whereClause = 'WHERE user_id = $1';
    let params = [userId];
    let countParams = [userId];

    if (search) {
      whereClause += ` AND to_tsvector('english', proposal) @@ plainto_tsquery('english', $2)`;
      params.push(search);
      countParams.push(search);
    }

    // Get debates
    const result = await query(
      `SELECT id, proposal, verdict, created_at 
       FROM debates ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) FROM debates ${whereClause}`,
      countParams
    );

    const total = parseInt(countResult.rows[0].count, 10);

    res.json({
      debates: result.rows.map(row => ({
        id: row.id,
        proposal: row.proposal,
        overallScore: row.verdict?.overall_score,
        recommendation: row.verdict?.recommendation,
        createdAt: row.created_at
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/debate/:id
 * Delete a debate
 */
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id: debateId } = req.params;
    const userId = req.userId;

    // Check ownership and delete
    const result = await query(
      'DELETE FROM debates WHERE id = $1 AND user_id = $2 RETURNING id',
      [debateId, userId]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Debate');
    }

    // Clean up Redis
    const redis = await getRedis();
    await redis.del(KEYS.debateConfig(debateId));
    await redis.del(KEYS.debateStatus(debateId));
    await redis.del(KEYS.debateTranscript(debateId));
    await redis.del(KEYS.debateComplete(debateId));

    logger.info('Debate deleted', { debateId, userId });

    res.json({ message: 'Debate deleted' });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/debate/:id/share
 * Generate public share token
 */
router.post('/:id/share', requireAuth, async (req, res, next) => {
  try {
    const { id: debateId } = req.params;
    const userId = req.userId;

    // Generate share token
    const { randomBytes } = require('crypto');
    const shareToken = randomBytes(32).toString('hex');
    const shareExp = new Date();
    shareExp.setDate(shareExp.getDate() + 7); // 7 days

    // Update debate
    const result = await query(
      `UPDATE debates 
       SET share_token = $1, share_exp = $2 
       WHERE id = $3 AND user_id = $4 
       RETURNING share_token`,
      [shareToken, shareExp, debateId, userId]
    );

    if (result.rows.length === 0) {
      // Check if it's in Redis (active debate)
      const redis = await getRedis();
      const completeData = await redis.get(KEYS.debateComplete(debateId));
      
      if (!completeData) {
        throw new NotFoundError('Debate');
      }

      const debate = JSON.parse(completeData);
      if (debate.userId !== userId) {
        throw new AuthorizationError();
      }

      // Store share token in Redis temporarily
      await redis.set(
        KEYS.shareToken(shareToken),
        debateId,
        { EX: TTL.share }
      );
    }

    logger.info('Share token generated', { debateId });

    res.json({
      shareToken,
      shareUrl: `/share/${shareToken}`,
      expiresAt: shareExp.toISOString()
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
