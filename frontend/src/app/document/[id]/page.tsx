import { API_URL } from "@/src/lib/config";
import { notFound } from "next/navigation";

async function getDoc(id: string) {
  const res = await fetch(`${API_URL}/verify/${id}`, {
    cache: "no-store",
  });

  return res.json();
}

async function getHistory(id: string) {
  const res = await fetch(
    `${API_URL}/documents/full-history/${id}`,
    {
      cache: "no-store",
    }
  );

  return res.json();
}

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // 🔥 FETCH IN PARALLEL (IMPORTANT)
  const [data, historyData] = await Promise.all([
    getDoc(id),
    getHistory(id),
  ]);

  if (!data.valid) return notFound();

  const doc = data.document;
  const timeline = historyData.timeline || [];

  const currentOwner =
    timeline.length > 0
      ? timeline[timeline.length - 1].to
      : doc.owner;

  // 🔥 SAFE METADATA PARSE
  let metadata: any = {};
  try {
    metadata =
      typeof doc.metadata === "string"
        ? JSON.parse(doc.metadata)
        : doc.metadata || {};
  } catch {
    metadata = {};
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* ================= HEADER ================= */}
      <div>
        <h1 className="text-2xl font-semibold">Document Details</h1>
        <p className="text-sm text-gray-500">
          Verified on PRAMAAN blockchain
        </p>
      </div>

      {/* ================= STATUS ================= */}
      <div className="border rounded-xl p-5 bg-green-50">
        <div className="text-green-700 font-semibold text-lg">
          ✔ Verified Authentic Document
        </div>
      </div>

      {/* ================= MAIN INFO ================= */}
      <div className="border rounded-xl p-6 space-y-3 bg-white shadow-sm">
        <div><strong>ID:</strong> {doc.id}</div>
        <div><strong>Owner:</strong> {currentOwner}</div>
        <div><strong>Issuer:</strong> {doc.issuer}</div>
        <div><strong>Type:</strong> {doc.type}</div>
        <div><strong>Status:</strong> {doc.status}</div>
      </div>

      {/* ================= METADATA ================= */}
      <div className="border rounded-xl p-6 bg-white shadow-sm">
        <h2 className="text-lg font-medium mb-3">
          Certificate Details
        </h2>

        <div className="grid grid-cols-2 gap-3 text-sm">
          {Object.entries(metadata).map(([key, value]) => (
            <div key={key}>
              <strong className="capitalize">{key}:</strong>{" "}
              {String(value)}
            </div>
          ))}
        </div>
      </div>

      {/* ================= 🔥 TIMELINE ================= */}
      <div className="border rounded-xl p-6 bg-white shadow-sm">
        <h2 className="text-lg font-medium mb-4">
          Blockchain Timeline
        </h2>

        {timeline.length === 0 ? (
          <div className="text-sm text-gray-500">
            No transaction history found
          </div>
        ) : (
          <div className="space-y-3">
            {timeline.map((t: any, i: number) => (
              <div
                key={i}
                className="border rounded-lg p-4 bg-gray-50"
              >
                {/* TYPE */}
                <div className="flex justify-between items-center mb-1">
                  <span className="font-semibold">
                    {t.type === "ISSUED" ? "📄 Issued" : "🔁 Transferred"}
                  </span>

                  <span className="text-xs text-gray-500">
                    Block #{t.height}
                  </span>
                </div>

                {/* FLOW */}
                <div className="text-sm">
                  <div><strong>From:</strong> {t.from}</div>
                  <div><strong>To:</strong> {t.to}</div>
                </div>

                {/* EXTRA */}
                {t.issuer && (
                  <div className="text-xs text-gray-500 mt-1">
                    Issuer: {t.issuer}
                  </div>
                )}

                {/* TX */}
                <div className="text-xs text-blue-600 mt-2 break-all">
                  TX: {t.txhash}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ================= ACTIONS ================= */}
      <div className="flex gap-3">
        <a
          href={`/verifier?doc=${doc.id}`}
          className="border px-4 py-2 rounded"
        >
          Verify Again
        </a>
      </div>

      {/* ================= RAW ================= */}
      <div className="border rounded-xl p-4 bg-gray-50">
        <div className="text-sm font-medium mb-2">Raw Data</div>
        <pre className="text-xs overflow-auto">
          {JSON.stringify(doc, null, 2)}
        </pre>
      </div>
    </div>
  );
}