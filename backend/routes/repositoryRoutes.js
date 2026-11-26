const express = require('express');
const repositoryController = require('../controllers/repositoryController');
const fileController = require('../controllers/fileController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadZip } = require('../middleware/upload');
const {
  repositoryIdParam,
  createRepositoryValidator,
  connectGithubValidator,
  listRepositoriesValidator,
  listFilesValidator,
  fileContentValidator,
  fileSearchValidator,
  relationshipsValidator
} = require('../validators/repositoryValidators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(listRepositoriesValidator, validate, repositoryController.list)
  .post(createRepositoryValidator, validate, repositoryController.create);

router.post(
  '/:id/upload',
  repositoryIdParam,
  validate,
  uploadZip.single('file'),
  repositoryController.upload
);

router.post(
  '/:id/connect-github',
  connectGithubValidator,
  validate,
  repositoryController.connectGithub
);

router.post('/:id/index', repositoryIdParam, validate, repositoryController.index);
router.get('/:id/index-status', repositoryIdParam, validate, repositoryController.indexStatus);

router.get('/:id/files', listFilesValidator, validate, fileController.list);
router.get('/:id/files/content', fileContentValidator, validate, fileController.content);
router.get('/:id/files/search', fileSearchValidator, validate, fileController.search);
router.get('/:id/files/relationships', relationshipsValidator, validate, fileController.relationships);

router.get('/:id', repositoryIdParam, validate, repositoryController.detail);
router.delete('/:id', repositoryIdParam, validate, repositoryController.remove);

module.exports = router;
