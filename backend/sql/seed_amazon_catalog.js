require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { importAmazonCatalog } = require('../services/amazonSerpCatalogImport');

importAmazonCatalog({ apiKey: process.env.SERPAPI_API_KEY || process.argv[2] || '', target: 1000 })
  .then((data) => {
    console.log(JSON.stringify(data, null, 2));
    process.exit(0);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
