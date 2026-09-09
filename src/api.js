'use strict';

const axios = require('axios');

const BASE_URL = process.env.SMMALL_API_URL || 'https://api.smmall.cloud';

function client(token) {
  return axios.create({
    baseURL: BASE_URL,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function getMe(token) {
  const { data } = await client(token).get('/v1/users/me');
  return data;
}

async function createUpload(token, domain, { name, mimeType, size }) {
  const { data } = await client(token).post(`/v1/files/${domain}`, {
    name,
    mimeType,
    size,
    type: 'simple',
  });
  return data;
}

async function putToS3(presignedUrl, fileBuffer, mimeType, uploadHeaders, onProgress) {
  await axios.put(presignedUrl, fileBuffer, {
    // R2 requires custom object metadata as request headers (S3 accepts them
    // hoisted into the presigned URL's query string; R2 does not). The API
    // returns them under `uploadHeaders`; forward them or R2 rejects the PUT
    // with SignatureDoesNotMatch. Empty/undefined for S3 uploads.
    headers: { 'Content-Type': mimeType, ...(uploadHeaders || {}) },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
    onUploadProgress(event) {
      if (onProgress && event.total) {
        onProgress(event.loaded, event.total);
      }
    },
  });
}

function buildDownloadUrl(domain, code, customDomain) {
  const host = customDomain || `${domain}.smmall.cloud`;
  return `https://${host}/${code}`;
}

module.exports = { getMe, createUpload, putToS3, buildDownloadUrl };
