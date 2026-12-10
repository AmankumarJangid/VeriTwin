"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.refresh = refresh;
exports.logout = logout;
exports.me = me;
const authService = __importStar(require("./auth.service"));
const errors_1 = require("../../utils/errors");
const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
function setRefreshCookie(res, refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: REFRESH_COOKIE_MAX_AGE,
    });
}
function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
    });
}
async function register(req, res, next) {
    try {
        const result = await authService.register(req.body);
        if (result.tokens?.refresh_token) {
            setRefreshCookie(res, result.tokens.refresh_token);
        }
        res.status(201).json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
}
async function login(req, res, next) {
    try {
        const result = await authService.login(req.body);
        if (result.tokens?.refresh_token) {
            setRefreshCookie(res, result.tokens.refresh_token);
        }
        res.json({ success: true, data: result });
    }
    catch (err) {
        next(err);
    }
}
async function refresh(req, res, next) {
    try {
        const refreshToken = (req.cookies && req.cookies[REFRESH_COOKIE_NAME]) || req.body?.refresh_token;
        if (!refreshToken) {
            return next((0, errors_1.unauthenticated)('Refresh token missing in cookie or request body'));
        }
        const tokens = await authService.refresh({ refresh_token: refreshToken });
        if (tokens.refresh_token) {
            setRefreshCookie(res, tokens.refresh_token);
        }
        res.json({ success: true, data: { tokens } });
    }
    catch (err) {
        next(err);
    }
}
async function logout(req, res, next) {
    try {
        const refreshToken = (req.cookies && req.cookies[REFRESH_COOKIE_NAME]) || req.body?.refresh_token;
        if (refreshToken) {
            await authService.logout({ refresh_token: refreshToken, userId: req.user?.id });
        }
        clearRefreshCookie(res);
        res.json({ success: true, data: { logged_out: true } });
    }
    catch (err) {
        next(err);
    }
}
async function me(req, res, next) {
    try {
        const user = await authService.getMe(req.user.id);
        res.json({ success: true, data: { user } });
    }
    catch (err) {
        next(err);
    }
}
