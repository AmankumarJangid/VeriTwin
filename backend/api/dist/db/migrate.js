"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const pool_1 = require("../db/pool");
// Standalone migrate script
(0, pool_1.migrate)()
    .then(() => {
    console.log('Migration complete');
    process.exit(0);
})
    .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
});
