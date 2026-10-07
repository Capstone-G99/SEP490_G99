const mysql = require('mysql2');

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '1',
  database: 'pianobeautydb'
});

connection.query('SELECT InstrumentTypeId, TypeName FROM instrumenttypes', (err, results) => {
  if (err) {
    console.error("DB error:", err);
  } else {
    console.log("Types:", results);
  }
  
  connection.query('SELECT ModelId, ModelName, InstrumentTypeId FROM instrumentmodels', (err, results2) => {
    if (err) console.error(err);
    else console.log("Models:", results2);
    connection.end();
  });
});

