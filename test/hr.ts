import { headerRole } from '../lib/smartParse';
for (const h of ['کد دانش آموزی', 'کد ملی', 'شناسه ملی', 'نام پدر', 'نوبت اول', 'ملاحظات', 'تلفن همراه', 'ردیف', 'نام خانوادگی و نام']) {
  console.log(JSON.stringify(h), '→', headerRole(h));
}
