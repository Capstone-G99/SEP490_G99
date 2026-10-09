const fs = require('fs');
const file = 'src/pages/admin/PurchaseProposalCreate.jsx';
let content = fs.readFileSync(file, 'utf8');

// The new price input field to insert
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
                            Giá nhập dự kiến *
                          </label>
                          <input
                            type="number"
                            className="sbm-input"
                            min="0"
                            style={{ height: "36px" }}
                            value={item.purchasePrice || ''}
                            onChange={(event) =>
                              patchLine(item.localId, {
                                purchasePrice: event.target.value,
                              })
                            }
                            required
                          />
                        </div>`;

content = content.replace(
    'gridColumn: "span 9"',
    'gridColumn: "span 6"'
);

const searchStr = `                          />
                        </div>

                        <div className="sbm-form-group" style={{ gridColumn: "span 6" }}>
                          <label`;

content = content.replace(searchStr, `                          />
                        </div>` + newField + `

                        <div className="sbm-form-group" style={{ gridColumn: "span 6" }}>
                          <label`);

fs.writeFileSync(file, content);
console.log("Updated UI");
