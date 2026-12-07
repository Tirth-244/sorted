import api from "./api";

export const authService = {
  async register({ email, fullName, password }) {
    const { data } = await api.post("/auth/register", {
      email,
      full_name: fullName,
      password,
    });
    return data;
  },

  async login({ email, password }) {
    const { data } = await api.post("/auth/login", { email, password });
    return data;
  },

  async getMe() {
    const { data } = await api.get("/auth/me");
    return data;
  },

  async logout() {
    const { data } = await api.post("/auth/logout");
    return data;
  },
};
