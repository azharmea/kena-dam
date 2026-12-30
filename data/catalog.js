// কোম্পানি, মালের ধরন ও মালের তালিকা।
// নিয়ম: একবার দেওয়া id কখনো বদলানো বা মোছা যাবে না (পুরোনো ইনভয়েস এগুলো ধরে চলে)।
// size: এক পিসে কতটুকু — g (গ্রাম), ml (মিলি), pc (সংখ্যা)। এটা থেকেই কেজি/লিটারের দাম বের হয়।
const n = (bn, en, ar) => ({ bn, en, ar });

export const suppliers = [
  { id: "sunbulah", name: n("সাম্বলা", "Sunbulah", "السنبلة") },
  { id: "family", name: n("ফ্যামিলি ট্রেডিং", "Family Trading", "العائلة الأولى") },
  { id: "aljameel", name: n("আল জামিল", "Al Jameel", "الجميل") },
];

export const groups = [
  { id: "fries", cat: "frozen", name: n("ফ্রেঞ্চ ফ্রাই", "French fries", "بطاطس مقلية") },
  { id: "samosa", cat: "frozen", name: n("সমুচার শিট / খামির", "Samosa sheets", "رقائق سمبوسة") },
  { id: "burger", cat: "frozen", name: n("চিকেন বার্গার", "Chicken burger", "برجر دجاج") },
  { id: "strips", cat: "frozen", name: n("চিকেন স্ট্রিপস", "Chicken strips", "ستربس دجاج") },
  { id: "kunafa", cat: "frozen", name: n("কুনাফার খামির", "Kunafa dough", "عجينة كنافة") },
  { id: "puff", cat: "frozen", name: n("পাফ পেস্ট্রি", "Puff pastry", "عجينة بف باستري") },
  { id: "honey", cat: "honey", name: n("প্রাকৃতিক মধু", "Natural honey", "عسل طبيعي") },
  { id: "honey-forest", cat: "honey", name: n("ব্ল্যাক ফরেস্ট মধু", "Black Forest honey", "عسل الغابة السوداء") },
  { id: "chips", cat: "snacks", name: n("আলুর চিপস", "Potato chips", "شيبس بطاطس") },
  { id: "choco-egg", cat: "snacks", name: n("চকলেট ডিম", "Chocolate egg", "بيض شوكولاتة") },
  { id: "milk", cat: "dairy", name: n("টিনের দুধ", "Canned milk", "حليب معلب") },
  { id: "cola", cat: "drinks", name: n("কোলা", "Cola", "كولا") },
  { id: "diet-cola", cat: "drinks", name: n("ডায়েট কোলা", "Diet cola", "دايت كولا") },
  { id: "citrus", cat: "drinks", name: n("সাইট্রাস ড্রিংকস", "Citrus drink", "مشروب حمضيات") },
  { id: "lemon-zero", cat: "drinks", name: n("লেমন জিরো", "Lemon zero", "ليمون زيرو") },
  { id: "pomegranate", cat: "drinks", name: n("ডালিম ড্রিংকস", "Pomegranate drink", "مشروب رمان") },
  { id: "cranberry", cat: "drinks", name: n("ক্র্যানবেরি ড্রিংকস", "Cranberry drink", "مشروب توت بري") },
];

const p = (id, group, brand, v, u, name, tags = "") => ({ id, group, brand, size: { v, u }, name, tags });

export const products = [
  p("sunbulah-kunafa-500", "kunafa", "Sunbulah", 500, "g", n("সাম্বলা কুনাফার খামির", "Sunbulah Konafah Dough", "السنبلة عجينة الكنافة"), "konafa kunafa knafeh"),
  p("sunbulah-burger-448", "burger", "Sunbulah", 448, "g", n("সাম্বলা চিকেন বার্গার (৮টি)", "Sunbulah Breaded Chicken Burger 8's", "السنبلة برجر الدجاج بالبقسماط"), "burgar barger"),
  p("sunbulah-fries-2500", "fries", "Sunbulah", 2500, "g", n("সাম্বলা ফ্রেঞ্চ ফ্রাই ১০ মিমি", "Sunbulah French Fries 10mm", "السنبلة بطاطس للقلي"), "alu aloo potato batata finger chips"),
  p("solo-samosa-360", "samosa", "Solo", 360, "g", n("সোলো সমুচার খামির", "Solo Sambosa Dough", "سولو عجينة سمبوسة"), "somucha samosa samboosa singara"),
  p("sunbulah-puff-400", "puff", "Sunbulah", 400, "g", n("সাম্বলা পাফ পেস্ট্রি শিট (১০টি)", "Sunbulah Puff Pastry Sheets 10's", "السنبلة رقائق بف باستري"), "paf pastry"),
  p("sun-strips-750", "strips", "Sun", 750, "g", n("সান চিকেন স্ট্রিপস", "Sun Breaded Chicken Strips", "صن ستربس دجاج"), "chiken murgi"),
  p("sary-honey-70", "honey", "Sary", 70, "g", n("সারি মধু", "Sary Natural Honey", "عسل ساري طبيعي"), "modhu asal"),
  p("sary-honey-125", "honey", "Sary", 125, "g", n("সারি মধু", "Sary Natural Honey", "عسل ساري طبيعي"), "modhu asal"),
  p("sary-honey-250", "honey", "Sary", 250, "g", n("সারি মধু", "Sary Natural Honey", "عسل ساري طبيعي"), "modhu asal"),
  p("sary-honey-400", "honey", "Sary", 400, "g", n("সারি মধু, স্কুইজ বোতল", "Sary Natural Honey, New Shape", "عسل ساري ضغاط"), "modhu asal squeeze"),
  p("sary-honey-500", "honey", "Sary", 500, "g", n("সারি মধু", "Sary Natural Honey", "عسل ساري طبيعي"), "modhu asal"),
  p("alshifa-honey-250", "honey", "Alshifa", 250, "g", n("আশ-শিফা মধু, স্কুইজ", "Alshifa Natural Honey Squeeze", "عسل الشفاء طبيعي"), "modhu asal shifa"),
  p("alshifa-honey-400", "honey", "Alshifa", 400, "g", n("আশ-শিফা মধু, স্কুইজ", "Alshifa Natural Honey Squeeze", "عسل الشفاء طبيعي"), "modhu asal shifa"),
  p("alshifa-forest-125", "honey-forest", "Alshifa", 125, "g", n("আশ-শিফা ব্ল্যাক ফরেস্ট মধু", "Alshifa Black Forest Honey", "الشفاء عسل الغابة السوداء"), "modhu asal shifa kalo"),
  p("alshifa-forest-250", "honey-forest", "Alshifa", 250, "g", n("আশ-শিফা ব্ল্যাক ফরেস্ট মধু", "Alshifa Black Forest Honey", "الشفاء عسل الغابة السوداء"), "modhu asal shifa kalo"),
  p("xl-cheese-chips-120", "chips", "XL", 120, "g", n("এক্সএল চিজ চিপস", "XL Cheese Potato Chips", "اكس ال شرائح بطاطس بالجبنة"), "chipse"),
  p("xl-stix-salt-35", "chips", "XL", 35, "g", n("এক্সএল স্টিক্স, হালকা লবণ", "XL Stix Lite Salt", "اكس ال ملح طبيعي"), "chipse sticks"),
  p("mostaf-samosa-plain-500", "samosa", "Mostaf", 500, "g", n("মোস্তাফ সমুচার শিট, সাধারণ", "Mostaf Samboosa Aadhi", "رقائق سمبوسة عادي"), "somucha samosa sambosa singara"),
  p("mostaf-samosa-crispy-500", "samosa", "Mostaf", 500, "g", n("মোস্তাফ সমুচার শিট, মচমচে", "Mostaf Samboosa Mukramees", "سمبوسة مقرمشة"), "somucha samosa sambosa singara crispy"),
  p("kinder-joy-boys-20", "choco-egg", "Kinder", 20, "g", n("কিন্ডার জয়, ছেলেদের", "Kinder Joy Boys", "كيندر جوي أولاد"), "kindar chocolate"),
  p("mk-fries-1000", "fries", "MK Foods", 1000, "g", n("এমকে ফ্রেঞ্চ ফ্রাই", "MK Foods French Fries", "ام كي بطاطس مقلية"), "alu aloo potato batata finger chips"),
  p("herfy-burger-672", "burger", "Herfy", 672, "g", n("হারফি চিকেন বার্গার (১২টি)", "Herfy Chicken Burger 12×56g", "برجر دجاج هرفي"), "burgar barger harfi"),
  p("luna-milk-400", "milk", "Luna", 400, "g", n("লুনা দুধ, বুফিয়া", "Luna Milk Boofia", "حليب لونا بوفية"), "dudh doodh haleeb"),
  p("kinza-pomegranate-320", "pomegranate", "Kinza", 320, "ml", n("কিনজা ডালিম", "Kinza Pomegranate", "كينزا رمان"), "kenza anar"),
  p("kinza-cranberry-320", "cranberry", "Kinza", 320, "ml", n("কিনজা ক্র্যানবেরি", "Kinza Cranberry", "كينزا توت بري"), "kenza"),
  p("kinza-citrus-320", "citrus", "Kinza", 320, "ml", n("কিনজা সাইট্রাস", "Kinza Citrus", "كينزا حمضيات"), "kenza"),
  p("kinza-cola-320", "cola", "Kinza", 320, "ml", n("কিনজা কোলা", "Kinza Cola", "كينزا كولا"), "kenza"),
  p("kinza-lemon-zero-320", "lemon-zero", "Kinza", 320, "ml", n("কিনজা লেমন জিরো", "Kinza Lemon Zero", "كينزا ليمون زيرو"), "kenza lebu"),
  p("kinza-pomegranate-250", "pomegranate", "Kinza", 250, "ml", n("কিনজা ডালিম", "Kinza Pomegranate", "كينزا رمان"), "kenza anar"),
  p("kinza-cranberry-250", "cranberry", "Kinza", 250, "ml", n("কিনজা ক্র্যানবেরি", "Kinza Cranberry", "كينزا توت بري"), "kenza"),
  p("kinza-cola-250", "cola", "Kinza", 250, "ml", n("কিনজা কোলা", "Kinza Cola", "كينزا كولا"), "kenza"),
  p("kinza-citrus-250", "citrus", "Kinza", 250, "ml", n("কিনজা সাইট্রাস", "Kinza Citrus", "كينزا حمضيات"), "kenza"),
  p("kinza-diet-cola-250", "diet-cola", "Kinza", 250, "ml", n("কিনজা ডায়েট কোলা", "Kinza Diet Cola", "كينزا دايت كولا"), "kenza"),
  p("kinza-lemon-zero-250", "lemon-zero", "Kinza", 250, "ml", n("কিনজা লেমন জিরো", "Kinza Lemon Zero", "كينزا ليمون زيرو"), "kenza lebu"),
];
