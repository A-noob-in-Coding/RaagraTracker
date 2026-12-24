const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlwares/authMiddleware");
const { connectGcr, disconnectGcr, gcrStatus, listGcrCourses, syncGcr, extractAnnouncementTasks } = require("../controllers/gcrController");

router.use(authMiddleware); // all GCR routes require auth

router.get("/status", gcrStatus);           // GET — is GCR connected?
router.post("/connect", connectGcr);        // POST { access_token } — save token
router.delete("/connect", disconnectGcr);   // DELETE — remove token
router.get("/courses", listGcrCourses);     // GET — list courses (uses stored token)
router.post("/sync", syncGcr);              // POST — full sync to DB
router.post("/extract-tasks", extractAnnouncementTasks);

module.exports = router;
