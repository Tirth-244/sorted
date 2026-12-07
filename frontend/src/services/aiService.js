import api from "./api";

export const aiService = {
  async sendMessage({ message, conversationId = null }) {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const { data } = await api.post("/ai/chat", {
      message,
      conversation_id: conversationId,
      timezone,
    });
    return data;
  },

  async confirmActions(payload) {
    const { data } = await api.post("/ai/confirm", payload);
    return data;
  },

  async listConversations() {
    const { data } = await api.get("/ai/conversations");
    return data;
  },

  async getConversation(conversationId) {
    const { data } = await api.get(`/ai/conversations/${conversationId}`);
    return data;
  },
};
