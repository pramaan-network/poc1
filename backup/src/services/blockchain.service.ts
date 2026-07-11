import { api } from "../lib/api";

export const getNodeStatus = async () => {
  const res = await api.get("/status");
  return res.data;
};
