import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { User } from './models/User.js';
import { Chat } from './models/Chat.js';
import { Message } from './models/Message.js';
import { Document } from './models/Document.js';
import { Upload } from './models/Upload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load .env from server dir or root
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '../.env') });

const toPlainReactions = (reactions) => {
  if (!reactions) return {};
  if (reactions instanceof Map) return Object.fromEntries(reactions);
  return reactions;
};

const isValidObjectId = (id) => typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);

class DatabaseManager {
  constructor() {
    this.isMongoConnected = false;
    this.ready = this.connectMongo();
  }

  async connectMongo() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI is not set. Add it to SyncSpace/server/.env or environment variables.');
    }

    const maskedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@');
    console.log(`📡 Connecting to MongoDB Atlas: ${maskedUri} ...`);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000
    });
    this.isMongoConnected = true;
    console.log('✅ MongoDB Atlas connected successfully!');
  }

  // ----------------- Users -----------------
  async findUserByEmailOrUsername(identifier) {
    const idf = (identifier || '').toLowerCase().trim();
    const u = await User.findOne({
      $or: [{ email: idf }, { username: idf }]
    }).lean();
    if (!u) return null;
    return { ...u, id: u._id.toString() };
  }

  async findUserById(id) {
    if (!isValidObjectId(id)) return null;
    const u = await User.findById(id).lean();
    return u ? { ...u, id: u._id.toString() } : null;
  }

  async createUser(userData) {
    const created = await User.create(userData);
    return created.toJSON();
  }

  async getAllUsers(excludeId) {
    const query = {
      username: { $exists: true, $ne: '' },
      ...(isValidObjectId(excludeId) ? { _id: { $ne: excludeId } } : {})
    };
    const users = await User.find(query).select('-passwordHash').lean();
    return users
      .map((u) => ({
        ...u,
        id: u._id.toString(),
        name: u.name || u.username || u.email || 'User',
        username: u.username || ''
      }))
      .filter((u) => u.id !== excludeId);
  }

  async updateUser(id, updates) {
    if (!isValidObjectId(id)) return null;
    const u = await User.findByIdAndUpdate(id, updates, { returnDocument: 'after' }).lean();
    return u ? { ...u, id: u._id.toString() } : null;
  }

  async updateUserProfile(id, updates) {
    return this.updateUser(id, updates);
  }

  // ----------------- Chats -----------------
  async getUserChats(userId) {
    const chats = await Chat.find({ members: userId }).sort({ updatedAt: -1 }).lean();
    return chats.map((c) => ({ ...c, id: c._id.toString() }));
  }

  async getDirectChat(userId1, userId2) {
    const chat = await Chat.findOne({
      type: 'direct',
      members: { $all: [userId1, userId2], $size: 2 }
    }).lean();
    return chat ? { ...chat, id: chat._id.toString() } : null;
  }

  async createChat(chatData) {
    const created = await Chat.create(chatData);
    return created.toJSON();
  }

  async getChatById(chatId) {
    if (!isValidObjectId(chatId)) return null;
    const c = await Chat.findById(chatId).lean();
    return c ? { ...c, id: c._id.toString() } : null;
  }

  async updateChatActiveMeeting(chatId, meetingData) {
    if (!isValidObjectId(chatId)) return;
    await Chat.findByIdAndUpdate(chatId, { activeMeeting: meetingData });
  }

  // ----------------- Messages -----------------
  async getChatMessages(chatId) {
    const msgs = await Message.find({ chatId }).sort({ createdAt: 1 }).lean();
    return msgs.map((m) => ({
      ...m,
      id: m._id.toString(),
      reactions: toPlainReactions(m.reactions),
      createdAt: m.createdAt?.toISOString ? m.createdAt.toISOString() : m.createdAt
    }));
  }

  async createMessage(msgData) {
    const snippetText =
      msgData.content || (msgData.attachment ? `📎 ${msgData.attachment.name || 'File'}` : '');

    const fullMsg = {
      ...msgData,
      readBy: msgData.readBy || [msgData.senderId],
      status: msgData.status || 'delivered'
    };
    const created = await Message.create(fullMsg);
    const createdJson = created.toJSON();
    createdJson.reactions = toPlainReactions(createdJson.reactions);

    if (isValidObjectId(msgData.chatId)) {
      await Chat.findByIdAndUpdate(msgData.chatId, {
        lastMessage: {
          id: createdJson.id,
          text: snippetText,
          senderId: msgData.senderId,
          createdAt: new Date()
        },
        updatedAt: new Date()
      });
    }

    return createdJson;
  }

  async deleteMessage(messageId) {
    if (!isValidObjectId(messageId)) return null;
    const msg = await Message.findById(messageId);
    if (!msg) return null;

    const chatId = msg.chatId;
    await Message.deleteOne({ _id: msg._id });

    const remainingLast = await Message.findOne({ chatId }).sort({ createdAt: -1 }).lean();
    const lastMessageUpdate = remainingLast
      ? {
          id: remainingLast._id.toString(),
          text:
            remainingLast.content ||
            (remainingLast.attachment ? `📎 ${remainingLast.attachment.name || 'File'}` : ''),
          senderId: remainingLast.senderId,
          createdAt: remainingLast.createdAt
        }
      : { id: null, text: '', senderId: null, createdAt: new Date() };

    if (isValidObjectId(chatId)) {
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: lastMessageUpdate,
        updatedAt: new Date()
      });
    }

    return {
      success: true,
      messageId: msg._id.toString(),
      chatId,
      lastMessage: lastMessageUpdate
    };
  }

  async markMessagesRead(chatId, userId) {
    await Message.updateMany(
      { chatId, readBy: { $ne: userId } },
      { $addToSet: { readBy: userId }, $set: { status: 'read' } }
    );
    return true;
  }

  async getUnreadCount(chatId, userId) {
    return await Message.countDocuments({
      chatId,
      senderId: { $ne: userId },
      readBy: { $ne: userId }
    });
  }

  async addReaction(messageId, emoji, userId) {
    if (!isValidObjectId(messageId)) return null;
    const msg = await Message.findById(messageId);
    if (!msg) return null;

    const currentReactions = msg.reactions?.get(emoji) || [];
    if (currentReactions.includes(userId)) {
      const next = currentReactions.filter((id) => id !== userId);
      if (next.length === 0) {
        msg.reactions.delete(emoji);
      } else {
        msg.reactions.set(emoji, next);
      }
    } else {
      msg.reactions.set(emoji, [...currentReactions, userId]);
    }
    await msg.save();
    const json = msg.toJSON();
    json.reactions = toPlainReactions(json.reactions);
    return json;
  }

  // ----------------- Documents (Word, Excel, PPT) -----------------
  async getUserDocuments(userId, chatId = null) {
    const query = { $or: [{ members: userId }, { ownerId: userId }] };
    if (chatId) {
      query.chatId = chatId;
    }
    const docs = await Document.find(query).sort({ updatedAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: d._id.toString() }));
  }

  async getDocumentById(docId) {
    if (!isValidObjectId(docId)) return null;
    const d = await Document.findById(docId).lean();
    return d ? { ...d, id: d._id.toString() } : null;
  }

  async createDocument(docData) {
    const fullDoc = {
      ...docData,
      isPublic: false,
      members: Array.from(new Set(docData.members || [docData.ownerId]))
    };
    const created = await Document.create(fullDoc);
    return created.toJSON();
  }

  async updateDocument(docId, updates) {
    if (!isValidObjectId(docId)) return null;
    const d = await Document.findByIdAndUpdate(
      docId,
      { ...updates, updatedAt: new Date() },
      { returnDocument: 'after' }
    ).lean();
    return d ? { ...d, id: d._id.toString() } : null;
  }

  async deleteDocument(docId) {
    if (!isValidObjectId(docId)) return null;
    const deleted = await Document.findByIdAndDelete(docId).lean();
    return deleted ? { ...deleted, id: deleted._id.toString() } : null;
  }

  // ----------------- Uploads (Stored in MongoDB) -----------------
  async createUpload({ name, type, size, data }) {
    const created = await Upload.create({ name, type, size, data });
    return {
      id: created._id.toString(),
      name: created.name,
      type: created.type,
      size: created.size
    };
  }

  async getUploadById(uploadId) {
    if (!isValidObjectId(uploadId)) return null;
    return await Upload.findById(uploadId).lean();
  }
}

export const db = new DatabaseManager();
