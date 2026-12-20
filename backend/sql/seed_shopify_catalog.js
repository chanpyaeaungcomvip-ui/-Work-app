require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { importShopifyCatalog } = require('../services/shopifyCatalogImport');

const shop = process.argv[2] || '';

importShopifyCatalog({ shop, replaceSeed: true })
  .then((data) => {
    console.log(JSON.stringify(data, null, 2));
    process.exit(0);
  })
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
