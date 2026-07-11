export default function Home() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">PRAMAAN Dashboard</h1>

      <div className="grid grid-cols-3 gap-4">
        <div className="border p-4 rounded-xl">
          <div className="text-sm text-gray-500">Documents</div>
          <div className="text-xl font-semibold">Live</div>
        </div>

        <div className="border p-4 rounded-xl">
          <div className="text-sm text-gray-500">Verification</div>
          <div className="text-xl font-semibold">Active</div>
        </div>

        <div className="border p-4 rounded-xl">
          <div className="text-sm text-gray-500">Network</div>
          <div className="text-xl font-semibold">Healthy</div>
        </div>
      </div>

      <div className="text-sm text-gray-600">
        PRAMAAN enables decentralized document verification using blockchain-based trust infrastructure.
      </div>
    </div>
  );
}