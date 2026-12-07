import api from "./api";

export const taskService = {
  async listTasks(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== "" && value !== null && value !== undefined && value !== false)
    );
    const { data } = await api.get("/tasks", { params: cleanParams });
    return data;
  },

  async createTask(payload) {
    const { data } = await api.post("/tasks", payload);
    return data;
  },

  async updateTask(taskId, payload) {
    const { data } = await api.patch(`/tasks/${taskId}`, payload);
    return data;
  },

  async completeTask(taskId) {
    const { data } = await api.post(`/tasks/${taskId}/complete`);
    return data;
  },

  async deleteTask(taskId) {
    await api.delete(`/tasks/${taskId}`);
  },
};
