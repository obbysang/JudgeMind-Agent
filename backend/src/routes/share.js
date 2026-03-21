/**
 * Share Routes
 * GET /api/share/:token - View shared debate (read-only, no auth)
 */

const express = require('express');
const { query } = require('../db/postgres');
const { getRedis, KEYS } = require('../db/redis');
const { NotFoundError } = require('../utils/errors');

const router = express.Router();

/**
 * GET /api/share/:token
 * View shared debate (public, no auth required)
 */
router.get('/:token', async (req, res, next) => {
  try {
    const { token } = req.params;

    // Try Redis first (for recently shared active debates)
    const redis = await getRedis();
    const debateId = await redis.get(KEYS.shareToken(token));

    if (debateId) {
      const completeData = await redis.get(KEYS.debateComplete(debateId));
      if (completeData) {
        const debate = JSON.parse(completeData);
        return res.json({
          id: debate.id,
          proposal: debate.proposal,
          transcript: debate.transcript,
          verdict: debate.verdict,
          createdAt: debate.createdAt,
          isShared: true
        });
      }
    }

    // Fall back to database
    const result = await query(
      `SELECT id, proposal, transcript, verdict, created_at, share_exp 
       FROM debates 
       WHERE share_token = $1 AND (share_exp IS NULL OR share_exp > NOW())`,
      [token]
    );

    if (result.rows.length === 0) {
      throw new NotFoundError('Shared debate');
    }

    const debate = result.rows[0];

    res.json({
      id: debate.id,
      proposal: debate.proposal,
      transcript: debate.transcript,
      verdict: debate.verdict,
      createdAt: debate.created_at,
      isShared: true
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
