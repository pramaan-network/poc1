export const getDocuments = async () => {
  const res = await fetch("process.env.NEXT_PUBLIC_API/documents");
  return res.json();
};
