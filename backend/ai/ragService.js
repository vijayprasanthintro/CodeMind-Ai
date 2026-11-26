const RepositoryFile = require('../models/RepositoryFile');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const ApiError = require('../utils/ApiError');
const { chatCompletion } = require('./aiClient');
const { resolveAIConfig } = require('../services/aiSettingsService');
const { retrieveContext } = require('../retrieval/retriever');
const {
  buildChatMessages,
  buildExplainFileMessages,
  buildTestMessages,
  buildImpactMessages,
  extractCitations
} = require('./promptBuilder');
const { generateStaticTests } = require('./staticTestGenerator');
const logger = require('../utils/logger');

function makeTitle(question) {
  return String(question)
    .replace(/\s+/g, ' ')
    .replace(/[#*`>]/g, '')
    .trim()
    .slice(0, 90) || 'New conversation';
}

function sourceFromFile(file) {
  return {
    fileId: file._id,
    path: file.path,
    startLine: 1,
    endLine: file.lines || 1,
    score: 1,
    snippet: ''
  };
}

async function loadFile(repositoryId, filePath) {
  const file = await RepositoryFile.findOne({ repository: repositoryId, path: filePath })
    .select('+content')
    .lean();
  if (!file) throw ApiError.notFound(`File "${filePath}" was not found in this repository`);
  return file;
}

async function relatedFilesFor(repositoryId, file) {
  const paths = new Set(file.resolvedImports || []);
  const importers = await RepositoryFile.find({ repository: repositoryId, resolvedImports: file.path })
    .select('path language lines')
    .limit(12)
    .lean();
  const imported = await RepositoryFile.find({
    repository: repositoryId,
    path: { $in: [...paths].slice(0, 12) }
  })
    .select('path language lines')
    .limit(12)
    .lean();

  const map = new Map();
  for (const item of [...imported, ...importers]) {
    if (item.path !== file.path) map.set(item.path, item);
  }
  return [...map.values()];
}

function validateCitations(content, knownPaths) {
  const { citations, unknown } = extractCitations(content, knownPaths);
  const warnings = [];
  if (unknown.length) {
    warnings.push(`The answer referenced paths that are not indexed in this repository: ${unknown.join(', ')}`);
  }
  return { citations, warnings };
}

async function getOrCreateConversation({ user, repository, conversationId, question }) {
  if (conversationId) {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: user._id,
      repository: repository._id
    });
    if (!conversation) throw ApiError.notFound('Conversation not found');
    return { conversation, isNew: false };
  }

  const conversation = await Conversation.create({
    user: user._id,
    repository: repository._id,
    title: makeTitle(question),
    lastMessageAt: new Date()
  });
  return { conversation, isNew: true };
}

async function loadHistory(conversationId) {
  if (!conversationId) return [];
  const messages = await Message.find({ conversation: conversationId })
    .sort({ createdAt: -1, _id: -1 })
    .limit(8)
    .select('role content')
    .lean();
  return messages.reverse();
}

/**
 * Grounded RAG answer for a repository question.
 */
async function answerQuestion({ user, repository, question, conversationId }) {
  if (repository.status !== 'ready') {
    throw ApiError.badRequest('This repository is not indexed yet. Finish indexing before asking questions.');
  }

  const { conversation, isNew } = await getOrCreateConversation({
    user,
    repository,
    conversationId,
    question
  });

  const retrieval = await retrieveContext({ repository, question, topK: 12 });
  const history = await loadHistory(conversation._id);

  let answer;
  let model = '';
  let provider = '';
  let usage = { prompt: 0, completion: 0, total: 0 };
  let latencyMs = 0;
  const warnings = [...(retrieval.warnings || [])];

  if (!retrieval.chunks.length) {
    answer = `The indexed repository does not contain enough evidence to answer this question.

No code chunks matched **${question.slice(0, 160)}**. Try:
- rephrasing with specific file, function or feature names
- re-indexing the repository if files were added recently
- asking about a module that exists in the indexed source tree`;
  } else {
    const config = await resolveAIConfig(user._id);
    if (!config.configured) {
      throw ApiError.serviceUnavailable(
        'AI is not configured. Add an OpenAI-compatible API key in Settings (or configure AI_API_KEY on the server) to ask questions about this repository.',
        'AI_NOT_CONFIGURED'
      );
    }

    const messages = buildChatMessages({ repository, question, retrieval, history });
    const startedAt = Date.now();
    const result = await chatCompletion({ config, messages });
    latencyMs = Date.now() - startedAt;
    answer = result.content;
    model = result.model;
    provider = result.provider;
    usage = result.usage;
  }

  const knownPaths = [
    ...retrieval.chunks.map((item) => item.chunk.path),
    ...(retrieval.relatedFiles || []).map((file) => file.path),
    ...(retrieval.fileSummaries || []).map((file) => file.path)
  ];
  const citationCheck = validateCitations(answer, knownPaths);
  warnings.push(...citationCheck.warnings);

  const [userMessage, assistantMessage] = await Message.create([
    {
      conversation: conversation._id,
      user: user._id,
      repository: repository._id,
      role: 'user',
      content: question
    },
    {
      conversation: conversation._id,
      user: user._id,
      repository: repository._id,
      role: 'assistant',
      content: answer,
      sources: retrieval.sources,
      provider,
      model,
      latencyMs,
      tokenUsage: usage,
      warnings
    }
  ]);

  conversation.messageCount += 2;
  conversation.lastMessagePreview = answer.replace(/\s+/g, ' ').slice(0, 160);
  conversation.lastMessageAt = new Date();
  if (isNew && conversation.title === 'New conversation') conversation.title = makeTitle(question);
  await conversation.save();

  return {
    conversation,
    userMessage,
    assistantMessage,
    sources: retrieval.sources,
    citations: citationCheck.citations,
    warnings,
    model,
    provider,
    usage,
    latencyMs,
    retrieval: {
      chunks: retrieval.chunks.length,
      embeddingModel: retrieval.embeddingInfo?.model || '',
      lexicalOnly: Boolean(retrieval.embeddingInfo?.lexicalOnly)
    }
  };
}

async function explainFile({ user, repository, filePath, question }) {
  if (repository.status !== 'ready') {
    throw ApiError.badRequest('Index this repository before explaining files.');
  }
  const config = await resolveAIConfig(user._id);
  if (!config.configured) {
    throw ApiError.serviceUnavailable(
      'AI is not configured. Add an API key in Settings to use file explanations.',
      'AI_NOT_CONFIGURED'
    );
  }

  const file = await loadFile(repository._id, filePath);
  const relatedFiles = await relatedFilesFor(repository._id, file);
  const messages = buildExplainFileMessages({ repository, file, relatedFiles, question });
  const startedAt = Date.now();
  const result = await chatCompletion({ config, messages });
  const latencyMs = Date.now() - startedAt;

  const knownPaths = [file.path, ...relatedFiles.map((item) => item.path)];
  const citationCheck = validateCitations(result.content, knownPaths);
  const sources = [sourceFromFile(file), ...relatedFiles.map(sourceFromFile)];

  return {
    answer: result.content,
    sources,
    citations: citationCheck.citations,
    warnings: citationCheck.warnings,
    file: {
      id: file._id,
      path: file.path,
      language: file.language,
      lines: file.lines,
      layer: file.layer,
      exports: file.exports,
      symbols: file.symbols
    },
    relatedFiles,
    model: result.model,
    provider: result.provider,
    usage: result.usage,
    latencyMs
  };
}

async function generateTests({ user, repository, filePath, framework = 'jest' }) {
  if (repository.status !== 'ready') {
    throw ApiError.badRequest('Index this repository before generating tests.');
  }

  const file = await loadFile(repository._id, filePath);
  const config = await resolveAIConfig(user._id);

  if (!config.configured) {
    const staticResult = generateStaticTests(file, { framework });
    return {
      ...staticResult,
      file: { path: file.path, language: file.language, lines: file.lines },
      warnings: ['No AI provider is configured. This test plan was generated by static analysis.'],
      model: '',
      provider: 'static'
    };
  }

  try {
    const messages = buildTestMessages({ repository, file, framework });
    const startedAt = Date.now();
    const result = await chatCompletion({ config, messages, maxTokens: 2600 });
    return {
      content: result.content,
      generatedBy: 'ai',
      framework,
      file: { path: file.path, language: file.language, lines: file.lines },
      warnings: [],
      model: result.model,
      provider: result.provider,
      usage: result.usage,
      latencyMs: Date.now() - startedAt
    };
  } catch (error) {
    logger.warn(`AI test generation failed, falling back to static analysis: ${error.message}`);
    const staticResult = generateStaticTests(file, { framework });
    return {
      ...staticResult,
      file: { path: file.path, language: file.language, lines: file.lines },
      warnings: [`AI generation failed (${error.message}). Falling back to static analysis.`],
      model: '',
      provider: 'static'
    };
  }
}

async function explainImpact({ user, repository, filePath, impact }) {
  const config = await resolveAIConfig(user._id);
  if (!config.configured) return { explanation: '', warnings: [] };

  const file = await loadFile(repository._id, filePath);
  try {
    const messages = buildImpactMessages({ repository, file, impact });
    const result = await chatCompletion({ config, messages, maxTokens: 1600 });
    return {
      explanation: result.content,
      model: result.model,
      provider: result.provider,
      warnings: []
    };
  } catch (error) {
    logger.warn(`Impact explanation failed: ${error.message}`);
    return {
      explanation: '',
      warnings: [`AI explanation unavailable: ${error.message}`]
    };
  }
}

module.exports = {
  answerQuestion,
  explainFile,
  generateTests,
  explainImpact,
  loadFile,
  relatedFilesFor,
  validateCitations
};
