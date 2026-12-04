'use strict';

/**
 * 管理员账号（独立于 users 表，集合名 admins）
 *
 * 典型流程：
 *   1. 超管在库中创建管理员文档（password 须先 bcrypt 哈希）
 *   2. POST /api/admin/login → 按 username 查本表 → 校验 status / bcrypt
 *   3. 签发 JWT → 访问 /api/admin/* 时中间件验 token 并核对 role
 */

const mongoose = require('mongoose');

// ── 字段定义 ──────────────────────────────────────────────
const AdminSchema = new mongoose.Schema(
  {
    // ── 登录凭证 ──────────────────────────────────────────
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 50,
      unique: true,
      // 登录名；与 POST /api/admin/login 的 body.username 对应
    },
    password: {
      type: String,
      required: true,
      trim: true,
      minlength: 6,
      maxlength: 150,
      // 仅存 bcrypt 哈希；注册/改密时用 bcrypt.hash，登录用 bcrypt.compare
    },

    // ── 资料（可选）──────────────────────────────────────
    displayName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: '',
      // 后台顶栏/列表展示用，可与 username 不同
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      // 选填；非空时全局唯一（见下方 partial 索引）
    },

    // ── 账号状态 ──────────────────────────────────────────
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'disabled',
      // active：允许登录；disabled：登录与 admin API 均应拒绝
    },

    // ── 权限角色（RBAC 入口）──────────────────────────────
    /**
     * 预设角色；中间件可先按 role 映射默认权限，再叠加 permissions 字段（若后续加回）
     *   super_admin — 全部权限，可创建其他管理员
     *   admin       — 常规运营（用户/订单/提现等）
     *   operator    — 偏日常运营，写操作受限
     *   viewer      — 只读
     */
    role: {
      type: String,
      enum: ['super_admin', 'admin', 'operator', 'viewer'],
      default: 'admin',
    },
  },
  {
    timestamps: true, // 自动维护 createdAt（创建时间）、updatedAt（最后修改）
  }
);

// ── 索引（加速查询 + 数据库层唯一约束）────────────────────
// username 已在字段上 unique: true，无需再 schema.index

// 后台「管理员列表」按 status / role 筛选时使用
AdminSchema.index({ status: 1, role: 1 });

// 仅对「已填写邮箱」的文档强制唯一；允许多个 email 为空字符串
AdminSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string', $gt: '' },
    },
  }
);

const AdminModel = mongoose.model('admins', AdminSchema);

module.exports = AdminModel;
