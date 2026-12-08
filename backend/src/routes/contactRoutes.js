const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const contactController = require('../controllers/contactController');

const router = express.Router();

router.use(authMiddleware);

// Static paths must come before '/:id'
router.get('/duplicates', contactController.listDuplicates);
router.post('/merge', contactController.mergeDuplicates);
router.get('/export', contactController.exportCsv);
router.post('/import', contactController.importCsv);

router.get('/', contactController.listContacts);
router.get('/:id', contactController.getContact);
router.post('/', contactController.createContact);
router.put('/:id', contactController.editContact);
router.delete('/:id', contactController.removeContact);

module.exports = router;
