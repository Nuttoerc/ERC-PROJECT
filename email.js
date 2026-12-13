/* อีเมลติดต่อกลับ — เก็บแยกจาก form เพื่อไม่ให้ส่งออกไปกับแบบ กฟ. 97(3)-03 */
const EmailContact = {
  field() { return document.getElementById('inpContactEmail'); },
  get() { return (this.field()?.value || '').trim(); },
  set(value) {
    const field = this.field();
    if (field) { field.value = value || ''; field.setCustomValidity(''); }
  },
  isValid() {
    const field = this.field();
    if (!field) return false;
    field.setCustomValidity('');
    return !!this.get() && field.validity.valid;
  }
};