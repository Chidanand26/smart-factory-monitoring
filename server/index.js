import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';

const app = express();
app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = 'smart_factory';
const COLLECTION = 'sensor_logs';

let client = null;

async function getCollection() {
  if (!client) {
    if (!MONGODB_URI) throw new Error('MONGODB_URI is not set in .env');
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log('Connected to MongoDB Atlas');
  }
  return client.db(DB_NAME).collection(COLLECTION);
}

app.post('/', async (req, res) => {
  try {
    const col = await getCollection();
    const result = await col.insertOne(req.body);
    res.status(201).json({ success: true, insertedId: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get('/', async (req, res) => {
  const { action = 'list', limit: limitStr = '50', machineId: machineIdStr, hours } = req.query;
  const limit = parseInt(limitStr);

  try {
    const col = await getCollection();

    if (action === 'list') {
      const logs = await col.find({}).sort({ timestamp: -1 }).limit(limit).toArray();
      return res.json(logs);
    }

    if (action === 'abnormal') {
      const logs = await col
        .find({ $or: [{ temperature: { $gt: 80 } }, { vibration: { $gt: 4.0 } }] })
        .sort({ timestamp: -1 })
        .limit(100)
        .toArray();
      return res.json(logs);
    }

    if (action === 'by_machine') {
      const machineId = parseInt(machineIdStr || '0');
      const logs = await col.find({ machineId }).sort({ timestamp: -1 }).limit(limit).toArray();
      return res.json(logs);
    }

    if (action === 'aggregate') {
      const results = await col
        .aggregate([
          {
            $group: {
              _id: '$machineId',
              machineName: { $first: '$machineName' },
              avgTemperature: { $avg: '$temperature' },
              maxVibration: { $max: '$vibration' },
              totalLogs: { $sum: 1 },
              faultCount: { $sum: { $cond: [{ $eq: ['$status', 'Fault'] }, 1, 0] } },
            },
          },
          { $sort: { avgTemperature: -1 } },
        ])
        .toArray();
      return res.json(results);
    }

    if (action === 'status_count') {
      const results = await col
        .aggregate([
          { $group: { _id: '$status', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
        .toArray();
      return res.json(results);
    }

    if (action === 'count') {
      const count = await col.countDocuments();
      return res.json({ count });
    }

    res.status(400).json({ error: 'Invalid action' });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/', async (req, res) => {
  const hours = parseInt(req.query.hours || '24');
  try {
    const col = await getCollection();
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    const result = await col.deleteMany({ timestamp: { $lt: cutoff } });
    res.json({ success: true, deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`MongoDB API server running on http://localhost:${PORT}`));
