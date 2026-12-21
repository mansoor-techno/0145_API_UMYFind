// Server-side validation (SEC-4). Each function returns an object of
// field -> message. An empty object means the input is valid.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NIM_RE = /^\d{8,15}$/;
const PHONE_RE = /^\+?\d{9,15}$/;

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';

function validatePassword(password) {
  if (isBlank(password)) return 'Password is required';
  if (String(password).length < 8) return 'Password must be at least 8 characters';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain letters and numbers';
  }
  return null;
}

// AUTH-2
function validateRegister(body) {
  const errors = {};
  if (isBlank(body.fullName)) errors.fullName = 'Full name is required';
  else if (String(body.fullName).trim().length > 100) errors.fullName = 'Full name is too long';

  if (isBlank(body.nim)) errors.nim = 'NIM is required';
  else if (!NIM_RE.test(String(body.nim).trim())) errors.nim = 'NIM must contain numbers only';

  if (isBlank(body.email)) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(String(body.email).trim())) errors.email = 'Email format is not valid';

  if (!isBlank(body.phone) && !PHONE_RE.test(String(body.phone).trim())) {
    errors.phone = 'Phone number is not valid';
  }

  const passwordError = validatePassword(body.password);
  if (passwordError) errors.password = passwordError;
  return errors;
}

function validateLogin(body) {
  const errors = {};
  if (isBlank(body.email)) errors.email = 'Email is required';
  if (isBlank(body.password)) errors.password = 'Password is required';
  return errors;
}

const CATEGORY_ICONS = ['electronics', 'wallet', 'key', 'bag', 'book', 'clothing', 'document', 'other'];
const FIELD_TYPES = ['text', 'number'];

// CAT-1
function validateCategory(body) {
  const errors = {};
  const name = isBlank(body.name) ? '' : String(body.name).trim();
  if (name.length < 3 || name.length > 40) errors.name = 'Name must be 3 to 40 characters';

  if (!CATEGORY_ICONS.includes(body.icon)) errors.icon = `Icon must be one of: ${CATEGORY_ICONS.join(', ')}`;

  const fields = body.customFields ?? [];
  if (!Array.isArray(fields)) {
    errors.customFields = 'Custom fields must be a list';
  } else if (fields.length > 5) {
    errors.customFields = 'A category can have at most 5 custom fields';
  } else {
    const keys = new Set();
    fields.forEach((f, i) => {
      if (!f || isBlank(f.label)) errors[`customFields[${i}].label`] = 'Label is required';
      if (!f || !FIELD_TYPES.includes(f.type)) errors[`customFields[${i}].type`] = 'Type must be text or number';
      const key = toFieldKey(f && f.label);
      if (keys.has(key)) errors[`customFields[${i}].label`] = 'Labels must be unique';
      keys.add(key);
    });
  }
  return errors;
}

// "Serial number" -> "serial_number"
function toFieldKey(label) {
  return String(label || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function normalizeCustomFields(fields = []) {
  return fields.map((f) => ({
    key: toFieldKey(f.label),
    label: String(f.label).trim(),
    type: f.type,
    required: Boolean(f.required),
  }));
}


const REPORT_TYPES = ['LOST', 'FOUND'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayString() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Multipart forms send everything as text: "true" / "1" -> true
const toBool = (v) => v === true || v === 'true' || v === '1' || v === 1;

function parseAttributes(raw) {
  if (raw === undefined || raw === null || raw === '') return {};
  if (typeof raw === 'object') return raw;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * REP-1 to REP-4. Checks a report form against its category's custom fields.
 * Returns { errors, data } where data holds the cleaned values.
 */
function validateReport(body, category, { hasPhoto }) {
  const errors = {};
  const type = String(body.type || '').toUpperCase();
  if (!REPORT_TYPES.includes(type)) errors.type = 'Choose Lost or Found';

  const title = String(body.title || '').trim();
  if (title.length < 5 || title.length > 100) errors.title = 'Title must be 5 to 100 characters';

  const description = String(body.description || '').trim();
  if (description.length > 500) errors.description = 'Description can be at most 500 characters';

  if (!category) errors.categoryId = 'Choose a category';

  const location = String(body.location || '').trim();
  if (!location) errors.location = 'Location is required';
  else if (location.length > 150) errors.location = 'Location is too long';

  const eventDate = String(body.eventDate || '').trim();
  if (!DATE_RE.test(eventDate) || Number.isNaN(Date.parse(eventDate))) errors.eventDate = 'Choose a valid date';
  else if (eventDate > todayString()) errors.eventDate = 'Date cannot be in the future';

  // REP-2: found items need a photo and the place where the item is kept now
  const storageLocation = String(body.storageLocation || '').trim();
  if (type === 'FOUND') {
    if (!storageLocation) errors.storageLocation = 'Say where the item is kept now';
    if (!hasPhoto) errors.photo = 'A photo is required for found items';
  }
  if (storageLocation.length > 150) errors.storageLocation = 'Storage location is too long';

  // REP-3: dynamic fields defined by the category
  const rawAttributes = parseAttributes(body.attributes);
  const attributes = {};
  if (rawAttributes === null) {
    errors.attributes = 'Extra fields are not valid';
  } else if (category) {
    for (const field of category.customFields) {
      const value = rawAttributes[field.key] === undefined ? '' : String(rawAttributes[field.key]).trim();
      if (!value) {
        if (field.required) errors[`attributes.${field.key}`] = `${field.label} is required`;
        continue;
      }
      if (field.type === 'number' && Number.isNaN(Number(value))) {
        errors[`attributes.${field.key}`] = `${field.label} must be a number`;
        continue;
      }
      if (value.length > 100) {
        errors[`attributes.${field.key}`] = `${field.label} is too long`;
        continue;
      }
      attributes[field.key] = value;
    }
  }

  return {
    errors,
    data: {
      type,
      title,
      description: description || null,
      categoryId: category ? category.id : null,
      location,
      eventDate,
      storageLocation: type === 'FOUND' ? storageLocation : storageLocation || null,
      attributes,
      showContact: toBool(body.showContact),
    },
  };
}

// USR-3: the admin edits a student (same rules as AUTH-2, without the password).
function validateStudentUpdate(body) {
  const errors = validateRegister({ ...body, password: 'Unused123' });
  if (body.isActive !== undefined && ![true, false, 'true', 'false'].includes(body.isActive)) errors.isActive = 'Active must be true or false';
  return errors;
}

// USR-6: name and phone on the user's own profile.
function validateProfile(body) {
  const errors = {};
  if (isBlank(body.fullName)) errors.fullName = 'Full name is required';
  else if (String(body.fullName).trim().length > 100) errors.fullName = 'Full name is too long';
  if (!isBlank(body.phone) && !PHONE_RE.test(String(body.phone).trim())) errors.phone = 'Phone number is not valid';
  return errors;
}

// USR-6: the current password is required to set a new one.
function validatePasswordChange(body) {
  const errors = {};
  if (isBlank(body.currentPassword)) errors.currentPassword = 'Current password is required';
  const passwordError = validatePassword(body.newPassword);
  if (passwordError) errors.newPassword = passwordError;
  else if (body.newPassword === body.currentPassword) errors.newPassword = 'New password must be different';
  return errors;
}

const CLAIM_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

// CLM-3: proof of ownership (20 to 500 characters) and a contact phone number.
function validateClaim(body) {
  const errors = {};
  const proofDescription = String(body.proofDescription || '').trim();
  if (proofDescription.length < 20) errors.proofDescription = 'Describe your proof in at least 20 characters';
  else if (proofDescription.length > 500) errors.proofDescription = 'Proof can be at most 500 characters';

  const contactPhone = String(body.contactPhone || '').trim();
  if (!contactPhone) errors.contactPhone = 'Phone number is required';
  else if (!PHONE_RE.test(contactPhone)) errors.contactPhone = 'Phone number is not valid';

  return { errors, data: { proofDescription, contactPhone } };
}

// CLM-8: approve or reject. A note is required when rejecting.
function validateReview(body) {
  const errors = {};
  const decision = String(body.decision || '').toUpperCase();
  if (!['APPROVED', 'REJECTED'].includes(decision)) errors.decision = 'Choose Approve or Reject';

  const note = String(body.note || '').trim();
  if (decision === 'REJECTED' && !note) errors.note = 'Write why the claim is rejected';
  if (note.length > 255) errors.note = 'Note can be at most 255 characters';

  return { errors, data: { decision, note: note || null } };
}

module.exports = {
  isBlank,
  validatePassword,
  validateRegister,
  validateLogin,
  validateCategory,
  normalizeCustomFields,
  CATEGORY_ICONS,
  REPORT_TYPES,
  validateReport,
  toBool,
  validateStudentUpdate,
  validateProfile,
  validatePasswordChange,
  CLAIM_STATUSES,
  validateClaim,
  validateReview,
};
