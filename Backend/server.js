const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const db = require('./config/db');

const bookingRoutes = require('./routes/roomRoutes');
const availabilityRoutes = require('./routes/availabilityRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const authRoutes = require('./routes/authRoutes');
const { requireManager } = require('./middleware/requireManager');
const { processDocumentCleanupQueue } = require('./controller/bookingController');

const app = express();

app.use(cors());
app.use(express.json());

if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be configured in Backend/.env');
}

app.use('/api/auth', authRoutes);
app.use('/api/bookings', requireManager, bookingRoutes);
app.use('/api/bookings/:bookingId/payments', requireManager, paymentRoutes);
app.use('/api/rooms', requireManager, availabilityRoutes);
app.use('/api/dashboard', requireManager, dashboardRoutes);

const PORT = Number(process.env.PORT || 5000);

const startServer = async () => {
    try {
        const database = await db.verifyConnection();
        console.log(`TiDB connection verified for database ${database.database} (version ${database.version}).`);
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            void processDocumentCleanupQueue();
            const cleanupInterval = setInterval(() => void processDocumentCleanupQueue(), 60_000);
            cleanupInterval.unref();
        });
    } catch (error) {
        const category = error.category || db.connectionErrorCategory(error);
        console.error(`Backend startup stopped: TiDB connection check failed (${category}).`);
        process.exitCode = 1;
    }
};

void startServer();
