import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MONGODB_URI = Deno.env.get("MONGODB_URI") || "";
const DB_NAME = "smart_factory";
const COLLECTION = "sensor_logs";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface SensorLog {
  _id?: string;
  machineId: number;
  machineName: string;
  temperature: number;
  vibration: number;
  pressure: number;
  status: string;
  timestamp: string;
}

let cachedClient: unknown = null;

async function getMongoClient() {
  if (cachedClient) return cachedClient;

  const { MongoClient } = await import("npm:mongodb@6.3.0");
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  cachedClient = client;
  return client;
}

async function getCollection() {
  const client = await getMongoClient() as { db: (name: string) => { collection: (name: string) => unknown } };
  const db = client.db(DB_NAME);
  return db.collection(COLLECTION) as {
    insertOne: (doc: SensorLog) => Promise<{ insertedId: unknown }>;
    find: (filter?: unknown) => { sort: (sort: unknown) => { limit: (n: number) => { toArray: () => Promise<SensorLog[]> } } };
    deleteMany: (filter: unknown) => Promise<{ deletedCount: number }>;
    aggregate: (pipeline: unknown[]) => { toArray: () => Promise<unknown[]> };
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "list";

  try {
    if (!MONGODB_URI) {
      return new Response(
        JSON.stringify({ error: "MONGODB_URI not configured. See setup instructions below.", setup: "Add MONGODB_URI secret in Supabase Dashboard → Edge Functions → Secrets. Format: mongodb+srv://username:password@cluster.mongodb.net" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const collection = await getCollection();

    if (req.method === "POST") {
      const body = await req.json() as SensorLog;
      const result = await collection.insertOne(body);
      return new Response(
        JSON.stringify({ success: true, insertedId: result.insertedId }),
        { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (req.method === "GET") {
      if (action === "list") {
        const limit = parseInt(url.searchParams.get("limit") || "50");
        const logs = await collection.find({}).sort({ timestamp: -1 }).limit(limit).toArray();
        return new Response(JSON.stringify(logs), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "abnormal") {
        const logs = await collection.find({
          $or: [
            { temperature: { $gt: 80 } },
            { vibration: { $gt: 4.0 } }
          ]
        }).sort({ timestamp: -1 }).limit(100).toArray();
        return new Response(JSON.stringify(logs), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "by_machine") {
        const machineId = parseInt(url.searchParams.get("machineId") || "0");
        const limit = parseInt(url.searchParams.get("limit") || "20");
        const logs = await collection.find({ machineId }).sort({ timestamp: -1 }).limit(limit).toArray();
        return new Response(JSON.stringify(logs), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "aggregate") {
        const pipeline = [
          {
            $group: {
              _id: "$machineId",
              machineName: { $first: "$machineName" },
              avgTemperature: { $avg: "$temperature" },
              maxVibration: { $max: "$vibration" },
              totalLogs: { $sum: 1 },
              faultCount: {
                $sum: { $cond: [{ $eq: ["$status", "Fault"] }, 1, 0] }
              }
            }
          },
          { $sort: { avgTemperature: -1 } }
        ];
        const results = await collection.aggregate(pipeline).toArray();
        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "status_count") {
        const pipeline = [
          { $group: { _id: "$status", count: { $sum: 1 } } },
          { $sort: { count: -1 } }
        ];
        const results = await collection.aggregate(pipeline).toArray();
        return new Response(JSON.stringify(results), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "count") {
        const count = await (collection as { countDocuments: () => Promise<number> }).countDocuments();
        return new Response(JSON.stringify({ count }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (req.method === "DELETE") {
      const hours = parseInt(url.searchParams.get("hours") || "24");
      const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
      const result = await collection.deleteMany({ timestamp: { $lt: cutoff.toISOString() } });
      return new Response(
        JSON.stringify({ success: true, deletedCount: result.deletedCount }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("MongoDB Error:", err);
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
