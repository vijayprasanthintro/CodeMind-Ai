jest.mock('../ai/aiClient', () => {
  const actual = jest.requireActual('../ai/aiClient');
  return { ...actual, chatCompletion: jest.fn() };
});

const env = require('../config/env');
const { chatCompletion } = require('../ai/aiClient');
const { app, request, registerUser, createIndexedRepository } = require('./helpers');

describe('AI RAG, test generation and impact analysis', () => {
  beforeEach(() => {
    chatCompletion.mockReset();
    env.ai.apiKey = '';
  });

  afterEach(() => {
    env.ai.apiKey = '';
  });

  test('answers a repository question with grounded sources and saves the conversation', async () => {
    const user = await registerUser();
    const { repository } = await createIndexedRepository(user);

    env.ai.apiKey = 'test-provider-key';
    chatCompletion.mockResolvedValue({
      content:
        'Login is implemented in `backend/controllers/authController.js:4-13`, where the controller loads the user, verifies the password hash and signs a JWT.',
      model: 'test-model',
      provider: 'openai',
      usage: { prompt: 120, completion: 40, total: 160 }
    });

    const response = await request(app)
      .post('/api/ai/chat')
      .set(user.auth)
      .send({ repositoryId: repository._id, message: 'Where is login implemented?' });

    expect(response.status).toBe(200);
    expect(response.body.data.messages[1].content).toContain('authController.js');
    expect(response.body.data.sources.length).toBeGreaterThan(0);
    expect(response.body.data.model).toBe('test-model');
    expect(chatCompletion).toHaveBeenCalledTimes(1);

    const conversationId = response.body.data.conversation._id;

    const conversations = await request(app).get('/api/ai/conversations').set(user.auth);
    expect(conversations.status).toBe(200);
    expect(conversations.body.data.conversations.length).toBe(1);
    expect(conversations.body.data.conversations[0].repository.name).toBe(repository.name);

    const detail = await request(app)
      .get(`/api/ai/conversations/${conversationId}`)
      .set(user.auth);
    expect(detail.status).toBe(200);
    expect(detail.body.data.messages.length).toBe(2);
    expect(detail.body.data.messages[0].role).toBe('user');

    const deleted = await request(app)
      .delete(`/api/ai/conversations/${conversationId}`)
      .set(user.auth);
    expect(deleted.status).toBe(200);

    const gone = await request(app)
      .get(`/api/ai/conversations/${conversationId}`)
      .set(user.auth);
    expect(gone.status).toBe(404);
  });

  test('returns a clear configuration error instead of inventing an AI answer', async () => {
    const user = await registerUser();
    const { repository } = await createIndexedRepository(user);

    const response = await request(app)
      .post('/api/ai/chat')
      .set(user.auth)
      .send({ repositoryId: repository._id, message: 'Explain the authentication flow' });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('AI_NOT_CONFIGURED');
    expect(chatCompletion).not.toHaveBeenCalled();
  });

  test('explains a file with AI and falls back to static test generation', async () => {
    const user = await registerUser();
    const { repository } = await createIndexedRepository(user);

    const staticTests = await request(app)
      .post('/api/ai/generate-tests')
      .set(user.auth)
      .send({ repositoryId: repository._id, path: 'backend/controllers/authController.js', framework: 'jest' });

    expect(staticTests.status).toBe(200);
    expect(staticTests.body.data.generatedBy).toBe('static-analysis');
    expect(staticTests.body.data.content).toContain('Test plan');
    expect(staticTests.body.data.content).toContain('login');

    env.ai.apiKey = 'test-provider-key';
    chatCompletion.mockResolvedValue({
      content: 'This controller handles authentication. See backend/controllers/authController.js:4-13.',
      model: 'test-model',
      provider: 'openai',
      usage: { prompt: 100, completion: 20, total: 120 }
    });

    const explanation = await request(app)
      .post('/api/ai/explain-file')
      .set(user.auth)
      .send({ repositoryId: repository._id, path: 'backend/controllers/authController.js' });

    expect(explanation.status).toBe(200);
    expect(explanation.body.data.answer).toContain('authentication');
    expect(explanation.body.data.sources.length).toBeGreaterThan(0);
  });

  test('computes deterministic impact analysis with optional AI commentary', async () => {
    const user = await registerUser();
    const { repository } = await createIndexedRepository(user);

    const response = await request(app)
      .post('/api/ai/impact-analysis')
      .set(user.auth)
      .send({ repositoryId: repository._id, path: 'backend/models/User.js' });

    expect(response.status).toBe(200);
    expect(response.body.data.impact.riskLevel).toBeDefined();
    expect(response.body.data.impact.affectedFiles.length).toBeGreaterThan(0);
    expect(response.body.data.explanation).toBe('');

    env.ai.apiKey = 'test-provider-key';
    chatCompletion.mockResolvedValue({
      content: 'Changing the User model affects authentication. See backend/models/User.js:1-16.',
      model: 'test-model',
      provider: 'openai',
      usage: { prompt: 80, completion: 20, total: 100 }
    });

    const withAI = await request(app)
      .post('/api/ai/impact-analysis')
      .set(user.auth)
      .send({ repositoryId: repository._id, path: 'backend/models/User.js' });

    expect(withAI.status).toBe(200);
    expect(withAI.body.data.explanation).toContain('User model');
  });

  test('validates AI request payloads', async () => {
    const user = await registerUser();
    const response = await request(app)
      .post('/api/ai/chat')
      .set(user.auth)
      .send({ repositoryId: 'bad-id', message: '' });
    expect(response.status).toBe(422);
  });
});
