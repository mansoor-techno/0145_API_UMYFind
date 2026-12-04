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

module.exports = {
  isBlank,
  validatePassword,
  validateRegister,
  validateLogin,
  validateCategory,
  normalizeCustomFields,
  CATEGORY_ICONS,
};
