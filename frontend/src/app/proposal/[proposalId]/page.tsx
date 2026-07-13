import { API_URL } from "@/src/lib/config";
import Link from "next/link";

async function getProposal(proposalId: string) {
  const res = await fetch(`${API_URL}/proposals/${proposalId}`);
  return res.json();
}

export default async function ProposalPage({ params }: any) {
  const data = await getProposal(params.proposalId);
  const p = data.proposal;

  if (!p) return <div>Not found</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold">
        Proposal #{p.id}
      </h1>

      {/* Core Info */}
      <div className="border p-4 rounded">
        <div><strong>Applicant:</strong> {p.applicant}</div>
        <div><strong>Domain:</strong> {p.domain}</div>
        <div><strong>Status:</strong> {p.status}</div>
      </div>

      {/* Approvals */}
      <div className="border p-4 rounded">
        <h2 className="font-medium mb-2">Approvals</h2>

        {p.approvals?.length === 0 && (
          <div className="text-gray-500">No approvals yet</div>
        )}

        {p.approvals?.map((a: string, i: number) => (
          <div key={i} className="text-green-600">
            ✔ {a}
          </div>
        ))}
      </div>

      {/* Future Action */}
      <div className="text-sm text-gray-500">
        Authority approval actions will appear here
      </div>
    </div>
  );
}