const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { findOwnedRepository } = require('../services/repositoryService');
const { answerQuestion, explainFile, generateTests, explainImpact } = require('../ai/ragService');
const { loadFileIndex, analyzeImpact } = require('../codebase/relationships');
const { generateArchitectureReport } = require('../architecture/reportService');

const chat = asyncHandler(async (req, res) => {
  const { repositoryId, message, conversationId } = req.body;
  const repository = await findOwnedRepository(req.user._id, repositoryId);

  if (repository.status !== 'ready') {
    throw ApiError.badRequest('This repository is not indexed yet. Wait for indexing to complete.');
  }

  const result = await answerQuestion({
    user: req.user,
    repository,
    question: message,
    conversationId: conversationId || null
  });

  res.json({
    success: true,
    data: {
      conversation: result.conversation,
      messages: [result.userMessage, result.assistantMessage],
      sources: result.sources,
      citations: result.citations,
      warnings: result.warnings,
      model: result.model,
      provider: result.provider,
      usage: result.usage,
      latencyMs: result.latencyMs,
      retrieval: result.retrieval
    }
  });
});

const listConversations = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const query = { user: req.user._id };

  if (req.query.repositoryId) {
    if (!mongoose.isValidObjectId(req.query.repositoryId)) {
      throw ApiError.badRequest('Invalid repository id');
    }
    const repository = await findOwnedRepository(req.user._id, req.query.repositoryId);
    query.repository = repository._id;
  }

  const [conversations, total] = await Promise.all([
    Conversation.find(query)
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('repository', 'name status source github.fullName')
      .lean(),
    Conversation.countDocuments(query)
  ]);

  res.json({
    success: true,
    data: {
      conversations,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
    }
  });
});

const getConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({
    _id: req.params.id,
    user: req.user._id
  }).populate('repository', 'name status source github.fullName');

  if (!conversation) throw ApiError.notFound('Conversation not found');

  const messages = await Message.find({ conversation: conversation._id })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  res.json({ success: true, data: { conversation, messages } });
});

const deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
  if (!conversation) throw ApiError.notFound('Conversation not found');

  await Promise.all([
    Message.deleteMany({ conversation: conversation._id }),
    Conversation.deleteOne({ _id: conversation._id })
  ]);

  res.json({ success: true, data: { deleted: true, id: conversation._id } });
});

const explainFileHandler = asyncHandler(async (req, res) => {
  const { repositoryId, path, question } = req.body;
  const repository = await findOwnedRepository(req.user._id, repositoryId);
  const result = await explainFile({ user: req.user, repository, filePath: path, question });
  res.json({ success: true, data: result });
});

const generateTestsHandler = asyncHandler(async (req, res) => {
  const { repositoryId, path, framework } = req.body;
  const repository = await findOwnedRepository(req.user._id, repositoryId);
  const result = await generateTests({
    user: req.user,
    repository,
    filePath: path,
    framework: framework || 'jest'
  });
  res.json({ success: true, data: result });
});

const impactAnalysis = asyncHandler(async (req, res) => {
  const { repositoryId, path } = req.body;
  const repository = await findOwnedRepository(req.user._id, repositoryId);
  if (repository.status !== 'ready') throw ApiError.badRequest('Index this repository first');

  const fileIndex = await loadFileIndex(repository._id);
  const impact = analyzeImpact(fileIndex, path);
  const ai = await explainImpact({ user: req.user, repository, filePath: path, impact });

  res.json({
    success: true,
    data: {
      impact,
      explanation: ai.explanation,
      warnings: ai.warnings,
      model: ai.model || '',
      provider: ai.provider || ''
    }
  });
});

const analyseProject = asyncHandler(async (req, res) => {
  const { repositoryId } = req.body;
  const repository = await findOwnedRepository(req.user._id, repositoryId);
  if (repository.status !== 'ready') throw ApiError.badRequest('Index this repository before analysing it');

  const report = await generateArchitectureReport({ repository, user: req.user });
  res.status(201).json({ success: true, data: { report } });
});

module.exports = {
  chat,
  listConversations,
  getConversation,
  deleteConversation,
  explainFile: explainFileHandler,
  generateTests: generateTestsHandler,
  impactAnalysis,
  analyseProject
};
