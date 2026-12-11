import { detectFamilyFirst, splitFamilyFirst } from '../lib/smartParse';
console.log(detectFamilyFirst(['ردیف', 'نام خانوادگی و نام', 'نام پدر']));
console.log(detectFamilyFirst(['نام و نام خانوادگی']));
console.log(detectFamilyFirst(['نام خانوادگی', 'نام']));
console.log(splitFamilyFirst('احمدی دوقزلو محمد'));
console.log(splitFamilyFirst('حسینی سیدمتین'));
console.log(splitFamilyFirst('یگانه فر اهورا'));
