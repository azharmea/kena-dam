// ছাপার ইনভয়েসে দোকান ও কোম্পানির আইনি তথ্য।
// নিয়ম: শুধু কাগজে স্পষ্ট পড়া গেলে বসবে, আন্দাজে নয়। না জানা থাকলে ঘরটাই দেওয়া হয় না।
// vat: ১৫ সংখ্যা, শুরু ও শেষে 3। cr: পুরোনো সি.আর., un: একীভূত জাতীয় নম্বর (700…)।
// আরবিতে "12487-2380" উল্টে যায়, তাই \u2066…\u2069 দিয়ে মোড়া
const n = (en, ar) => ({ en, ar });
const almarai = { name: n("Almarai Company", "شركة المراعي"), vat: "300055335610003", cr: "1010084223", tel: "011 2703234", addr: n("7934 Al Wahrani, Al Ezdihar Dist., Unit 200, Riyadh 12487-2380", "7934 الوهراني، حي الازدهار، وحدة 200، الرياض \u206612487-2380\u2069") };

export const details = {
  // উৎস: ভ্যাট সনদ, সি.আর. সনদ, জাতীয় ঠিকানা ও দোকানের লাইসেন্স (মালিক দিয়েছেন ৩১/১২/২০২৬)
  shop: { name: n("Naseem Al Ashjar Trading Est.", "مؤسسة نسيم الأشجار للتجارة"), vat: "302010185100003", cr: "1010140360", un: "7002209059", addr: n("7569 Qandahar St., Al Yarmuk Dist., Riyadh 13251-2241 (RFYA7569)", "7569 شارع قندهار، حي اليرموك، الرياض \u206613251-2241 (RFYA7569)\u2069") },
  suppliers: {
    family: { name: n("Family Trading Co.", "شركة العائلة الأولى للتجارة"), vat: "310480470900003", cr: "1010259017", tel: "011 2722248", addr: n("P.O. Box 275310, Riyadh 11314", "ص.ب 275310، الرياض 11314") },
    aljameel: { name: n("Al Jameel International Trading Co. Ltd", "شركة الجميل العالمية للتجارة المحدودة"), vat: "300796372300003", cr: "4030151982", tel: "012 6363455", addr: n("7702 King Faisal Branch Rd, Al Mahjar Dist., Jeddah 22511", "7702 شارع الملك فيصل الفرعي، حي المحجر، جدة 22511") },
    alraed: { name: n("Saudi Al Raed Factory Co. for Industry", "شركة المصنع السعودي الرائد للصناعة"), vat: "310154642200003", cr: "1011023398", addr: n("Bldg 3437, As Sulay, Riyadh 16417", "مبنى 3437، السلي، الرياض 16417") },
    almarai, "almarai-dairy": almarai,
    panda: { name: n("Panda Retail Company", "شركة بنده للتجزئة"), vat: "300056521610003", addr: n("Bldg 4885, Al Faisaliah Dist., Riyadh 12863", "مبنى 4885، حي الفيصلية، الرياض 12863") },
    othaim: { name: n("Abdullah Al Othaim Markets Co.", "شركة أسواق عبدالله العثيم"), vat: "300057178310003", tel: "920000702", addr: n("As Sulay, Riyadh", "السلي، الرياض") },
    "economic-hall": { name: n("The Economic Hall", "الصالة الاقتصادية"), vat: "311293916300003", addr: n("Al Jazirah Branch, Riyadh", "فرع الجزيرة، الرياض") },
    nadec: { name: n("The National Agricultural Development Co.", "الشركة الوطنية للتنمية الزراعية نادك"), vat: "300055853500003", addr: n("P.O. Box 2557, Riyadh 11461", "ص.ب 2557، الرياض 11461") },
    abisco: { name: n("Al Babtain Biscuit Manufacturing and Foodstuff Co. Ltd", "شركة البابطين لصناعة البسكويت والمواد الغذائية المحدودة"), vat: "300044187200003" },
    nukhba: { name: n("Al Nukhba Spices Factory Co.", "شركة مصنع بهارات النخبة لتعبئة وتغليف المواد الغذائية"), vat: "312705886900003", tel: "0555233457", addr: n("Ishaq Al Yazidi St., As Sulay, Riyadh", "شارع إسحاق اليزيدي، حي السلي، الرياض") },
    masdar: { name: n("Masdar Al Hayat Food Industries Co.", "شركة مصدر الحياة للصناعات الغذائية"), vat: "300046824400003", tel: "011 2656000", addr: n("2nd Industrial City, Riyadh \u206614336-8491\u2069", "المدينة الصناعية الثانية، الرياض \u206614336-8491\u2069") },
    alsafi: { name: n("Al Safi Danone Co. Ltd", "شركة الصافي دانون المحدودة"), vat: "300048685510003", cr: "1011010515", addr: n("Bldg 6780, Eastern Ring Rd, Al Faisaliyah Dist., P.O. Box 10525, Riyadh 11443", "مبنى 6780، الطريق الدائري الشرقي، حي الفيصلية، ص.ب 10525، الرياض 11443") },
    greenvalley: { name: n("Green Valley Arabia Company For Industry", "شركة الوادي الأخضر العربية للصناعة"), vat: "311136484200003", cr: "1010757797", tel: "0112411123", addr: n("P.O. Box 1031, Riyadh", "ص.ب 1031، الرياض") },
    luna: { name: n("National Food Industries Co. Ltd", "الشركة الوطنية للصناعات الغذائية المحدودة"), vat: "300206264200003", addr: n("Industrial Area, Phase 5, Jeddah", "جدة، المنطقة الصناعية، المرحلة الخامسة") },
    // ভ্যাট নম্বর কাগজের ছবিতে ঝাপসা বা কাটা, তাই দেওয়া হয়নি (arla); সাম্বলার মাথাই ছবিতে নেই
    nbcc: { name: n("National Biscuits & Confectionery Co.", "الشركة الوطنية لصناعة البسكويت والحلويات"), vat: "300195659400003", addr: n("Industrial City, Phase 4, Jeddah", "المنطقة الصناعية، المرحلة الرابعة، جدة") },
    arla: { name: n("Arla Foods", "آرلا فودز"), tel: "011 4981414", addr: n("Head office, Riyadh", "المركز الرئيسي، الرياض") },
  },
};
