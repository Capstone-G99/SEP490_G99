const fs = require('fs');
const file = 'src/pages/admin/PurchaseProposalCreate.jsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    'purchasePrice: "",\n  note: "",',
    'condition: "New",\n  purchasePrice: "",\n  note: "",'
);
content = content.replace(
    /purchasePrice: Number\(item\.purchasePrice \|\| 0\),\s*note: item\.note \? item\.note\.trim\(\) : null,/,
    'condition: item.condition,\n          purchasePrice: Number(item.purchasePrice || 0),\n          note: item.note ? item.note.trim() : null,'
);

const newField = `
                        <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                          <label
                            style={{
                              fontSize: "12px",
                              fontWeight: "600",
                              color: "#475569",
                              marginBottom: "6px",
                              display: "block",
                            }}
                          >
                            Tình trạng *
                          </label>
                          <select
                            className="sbm-input"
                            style={{ height: "36px" }}
                            value={item.condition || "New"}
                            onChange={(event) =>
                              patchLine(item.localId, {
                                condition: event.target.value,
                              })
                            }
                            required
                          >
                            <option value="New">Đàn mới (New)</option>
                            <option value="Used">Đàn cũ (Used)</option>
                          </select>
                        </div>`;

content = content.replace(
    'gridColumn: "span 6"',
    'gridColumn: "span 3"'
);

const searchStr = `                          />
                        </div>

                        <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                          <label
                            style={{
                              fontSize: "12px",
                              fontWeight: "600",
                              color: "#475569",
                              marginBottom: "6px",
                              display: "block",
                            }}
                          >
                            Ghi chú sản phẩm`;

content = content.replace(searchStr, `                          />
                        </div>` + newField + `

                        <div className="sbm-form-group" style={{ gridColumn: "span 3" }}>
                          <label
                            style={{
                              fontSize: "12px",
                              fontWeight: "600",
                              color: "#475569",
                              marginBottom: "6px",
                              display: "block",
                            }}
                          >
                            Ghi chú sản phẩm`);

fs.writeFileSync(file, content);
console.log("Updated Create UI");
