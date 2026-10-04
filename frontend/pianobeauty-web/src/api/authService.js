import users from "../data/users.json";

export const login = async (identifier, password) => {
  // Simulate an API request
  await new Promise((resolve) => setTimeout(resolve, 500));

  const user = users.find(
    (item) =>
      (item.email.toLowerCase() === identifier.trim().toLowerCase() ||
        item.username.toLowerCase() === identifier.trim().toLowerCase()) &&
      item.password === password
  );

  if (!user) {
    throw new Error("Email, tên đăng nhập hoặc mật khẩu không chính xác.");
  }

  if (user.status !== "ACTIVE") {
    throw new Error("Tài khoản đã bị khóa.");
  }

  // Do not return the password
  const { password: _, ...safeUser } = user;

  return safeUser;
};