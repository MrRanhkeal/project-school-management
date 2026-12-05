'use strict';

const { asyncHandler, ok } = require('@school/shared');
const service = require('../service/department.service');
const logErr = require('@school/shared/middleware/logErr');

exports.list = asyncHandler(async (req, res) => {
    try {
        const { items, ...meta } = await service.list(req.query);
        ok(res, items, meta);
    } catch (err) {
        logErr('academic.department.list', err, req);
        throw err;
    }
});
exports.get = asyncHandler(async (req, res) => {
    try {
        ok(res, await service.getById(req.params.id))
    }
    catch (err) {
        logErr('academic.department.get', err, req);
        throw err;
    }
});

exports.create = asyncHandler(async (req, res) => {
    try {
        ok(res, await service.create(req.body), undefined, 201)
    } catch (err) {
        logErr('academic.department.create', err, req);
        throw err;
    }
});
exports.update = asyncHandler(async (req, res) => {
    try {
        ok(res, await service.update(req.params.id, req.body))
    } catch (err) {
        logErr('academic.department.update', err, req);
        throw err;
    }
});

exports.remove = asyncHandler(async (req, res) => {
    try{
        await service.remove(req.params.id);
        ok(res, { message: 'Department deleted' });
    }catch(err){
        logErr('academic.department.remove', err, req);
        throw err;
    }
});

