const fs = require('fs');

const filePath = 'd:\\SEP490_G99\\SEP490_G99\\frontend\\pianobeauty-web\\src\\pages\\admin\\PersonnelManagement.jsx';
let content = fs.readFileSync(filePath, 'utf8');

// Add resetPasswordRequested field
content = content.replace(
  '        date: new Date(item.createdAt).toLocaleDateString("vi-VN"),\n      })));',
  '        date: new Date(item.createdAt).toLocaleDateString("vi-VN"),\n        resetPasswordRequested: item.resetPasswordRequested,\n      })));'
);

// Add handleResetPassword function
content = content.replace(
  '  const openAddModal = () => {',
  `  const handleResetPassword = async (userId) => {
    try {
      if (window.confirm("Bạn có chắc chắn muốn cấp lại mật khẩu cho nhân viên này?")) {
        const result = await userService.resetPassword(userId);
        alert(\`Mật khẩu mới đã được tạo:\\n\\n\${result.newPassword}\\n\\nVui lòng cung cấp mật khẩu này cho nhân viên.\`);
        loadStaff();
      }
    } catch (error) {
      alert("Lỗi khi cấp lại mật khẩu: " + apiErrorMessage(error));
    }
  };

  const openAddModal = () => {`
);

// Update status column
content = content.replace(
  `                          {person.status}\r
                        </span>\r
                      </td>`,
  `                          {person.status}
                        </span>
                        {person.resetPasswordRequested && (
                          <span style={{ display: "inline-block", marginLeft: "8px", padding: "2px 6px", fontSize: "11px", backgroundColor: "#ffc107", color: "#000", borderRadius: "4px", fontWeight: "bold" }}>
                            Yêu cầu cấp lại MK
                          </span>
                        )}
                      </td>`
).replace( // Try both \r\n and \n just in case
  `                          {person.status}\n                        </span>\n                      </td>`,
  `                          {person.status}
                        </span>
                        {person.resetPasswordRequested && (
                          <span style={{ display: "inline-block", marginLeft: "8px", padding: "2px 6px", fontSize: "11px", backgroundColor: "#ffc107", color: "#000", borderRadius: "4px", fontWeight: "bold" }}>
                            Yêu cầu cấp lại MK
                          </span>
                        )}
                      </td>`
);

// Update actions column
content = content.replace(
  `                      <td>\r
                        <button\r
                          type="button"\r
                          className="personnel-outline-button"\r
                          onClick={() => openStaffModal(person, "view")}\r
                        >\r
                          Hồ sơ\r
                        </button>\r
                      </td>`,
  `                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="personnel-outline-button"
                            onClick={() => openStaffModal(person, "view")}
                          >
                            Hồ sơ
                          </button>
                          {person.resetPasswordRequested && (
                            <button
                              type="button"
                              className="personnel-primary-button"
                              onClick={() => handleResetPassword(person.id)}
                            >
                              Cấp lại MK
                            </button>
                          )}
                        </div>
                      </td>`
).replace(
  `                      <td>\n                        <button\n                          type="button"\n                          className="personnel-outline-button"\n                          onClick={() => openStaffModal(person, "view")}\n                        >\n                          Hồ sơ\n                        </button>\n                      </td>`,
  `                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="personnel-outline-button"
                            onClick={() => openStaffModal(person, "view")}
                          >
                            Hồ sơ
                          </button>
                          {person.resetPasswordRequested && (
                            <button
                              type="button"
                              className="personnel-primary-button"
                              onClick={() => handleResetPassword(person.id)}
                            >
                              Cấp lại MK
                            </button>
                          )}
                        </div>
                      </td>`
);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated PersonnelManagement.jsx');
