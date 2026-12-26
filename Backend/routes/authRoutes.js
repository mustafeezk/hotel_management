const express = require('express');
const { login, currentManager } = require('../controller/authController');
const { requireManager } = require('../middleware/requireManager');

const router = express.Router();

router.post('/login', login);
router.get('/me', requireManager, currentManager);

module.exports = router;
