-- 数据库初始化脚本
CREATE DATABASE IF NOT EXISTS lose_weight_db DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE lose_weight_db;

-- 1. 用户表
CREATE TABLE IF NOT EXISTS `users` (
    `id` BIGINT AUTO_INCREMENT COMMENT '主键ID',
    `username` VARCHAR(64) COMMENT '用户名/昵称',
    `avatar` VARCHAR(255) COMMENT '头像URL',
    `mobile` VARCHAR(20) UNIQUE COMMENT '手机号',
    `openid` VARCHAR(64) COMMENT '微信OpenID',
    `height` INT COMMENT '身高(cm)',
    `target_weight` DECIMAL(5,2) COMMENT '目标体重(kg)',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 2. 每日记录表
CREATE TABLE IF NOT EXISTS `daily_records` (
    `id` BIGINT AUTO_INCREMENT COMMENT '主键ID',
    `user_id` BIGINT NOT NULL COMMENT '用户ID',
    `record_date` DATE NOT NULL COMMENT '记录日期',
    `weight` DECIMAL(5,2) NOT NULL COMMENT '体重(kg)',
    `body_fat` DECIMAL(4,1) COMMENT '体脂率(%)',
    `exercise_note` VARCHAR(255) COMMENT '运动备注',
    `diet_note` VARCHAR(255) COMMENT '饮食备注',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_date` (`user_id`, `record_date`),
    INDEX `idx_user_date` (`user_id`, `record_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='每日记录表';

-- 3. 小队表
CREATE TABLE IF NOT EXISTS `teams` (
    `id` BIGINT AUTO_INCREMENT COMMENT '主键ID',
    `name` VARCHAR(64) NOT NULL COMMENT '小队名称',
    `invite_code` VARCHAR(10) UNIQUE NOT NULL COMMENT '邀请码',
    `start_date` DATE COMMENT '开始日期',
    `end_date` DATE COMMENT '结束日期',
    `status` TINYINT DEFAULT 0 COMMENT '状态 0:进行中 1:已结束',
    `created_by` BIGINT NOT NULL COMMENT '创建人ID',
    `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小队表';

-- 4. 小队成员表
CREATE TABLE IF NOT EXISTS `team_members` (
    `id` BIGINT AUTO_INCREMENT COMMENT '主键ID',
    `team_id` BIGINT NOT NULL COMMENT '小队ID',
    `user_id` BIGINT NOT NULL COMMENT '用户ID',
    `initial_weight` DECIMAL(5,2) COMMENT '入队时体重',
    `join_date` DATETIME DEFAULT CURRENT_TIMESTAMP COMMENT '加入时间',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_team_user` (`team_id`, `user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='小队成员表';
