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

async function putToS3(presignedUrl, fileBuffer, mimeType, onProgress) {
  await axios.put(presignedUrl, fileBuffer, {
    headers: { 'Content-Type': mimeType },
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
