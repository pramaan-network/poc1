export const getDocuments = async () => {
  const res = await fetch("http://localhost:4000/documents");
  return res.json();
};
