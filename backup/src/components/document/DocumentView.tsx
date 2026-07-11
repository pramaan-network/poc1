"use client";

export default function DocumentView({ doc }: any) {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold">Document Detail</h1>

      <div className="border rounded-xl p-6 space-y-2">
        <p><b>ID:</b> {doc.id}</p>
        <p><b>Hash:</b> {doc.hash}</p>
        <p><b>Owner:</b> {doc.owner}</p>
        <p><b>Issuer:</b> {doc.issuer}</p>
        <p><b>Type:</b> {doc.type}</p>
        <p><b>Status:</b> {doc.status}</p>

        <p className="mt-4"><b>Metadata:</b></p>
        <pre className="bg-gray-100 p-3 rounded text-sm">
          {doc.metadata}
        </pre>
      </div>
    </div>
  );
}