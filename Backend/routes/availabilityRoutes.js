const express = require('express');
const router = express.Router();

const { getRooms } = require('../controller/roomController');

router.get('/', getRooms);

module.exports = router;
