// One-off: replaces old indexes with the ones in the models. Run: node scripts/fixIndexes.js
require("dotenv").config();
const mongoose = require("mongoose");
const models = [require("../models/User"), require("../models/Course")];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
  for (const model of models) console.log(model.modelName, "dropped:", await model.syncIndexes());
  await mongoose.disconnect();
})().catch((err) => { console.error(err.message); process.exit(1); });
