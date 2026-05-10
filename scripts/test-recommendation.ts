/**
 * Test harness for recommendation evaluation (Precision@K, Recall@K, NDCG, MRR)
 *
 * Noi don gian: file nay dung de cham diem AI/Gorse goi y sach.
 * No so sanh:
 * - ground truth: nhung sach user that su phu hop/thich
 * - recommendations: nhung sach AI/Gorse de xuat
 *
 * Ket qua khong phai dung/sai tuyet doi, ma la cac chi so danh gia chat luong.
 *
 * Usage (dry-run):
 * node node_modules/ts-node/dist/bin.js --compiler-options '{"module":"CommonJS"}' scripts/test-recommendation.ts --groundTruth=scripts/test-data/recommendation-ground-truth.sample.json --simulated=scripts/test-data/recommendation-simulated-recs.sample.json --k=5 --dry-run
 */

import { config } from 'dotenv';
config();

import { resolve } from 'path';
import { register } from 'tsconfig-paths';

register({
  baseUrl: resolve(__dirname, '..'),
  paths: { '@/*': ['./src/*'] },
});

import fs from 'fs/promises';
import path from 'path';
import { GorseService } from '../src/services/gorse.service';

type GroundTruthMap = Record<string, (string | number)[]>;
type RecMap = Record<string, string[]>;

// Doc tham so truyen tu command line, vi du:
// --groundTruth=... --simulated=... --k=5 --dry-run
function parseArgs() {
  const raw = process.argv.slice(2);
  const args: Record<string, string | boolean> = {};
  for (const token of raw) {
    if (token.startsWith('--')) {
      const [k, v] = token.split('=');
      args[k.replace(/^--/, '')] = v === undefined ? true : v;
    }
  }
  return args;
}

// Chuan hoa user id ve format ma Gorse dung.
// Vi du: "2" -> "user_2", con "user_1" thi giu nguyen.
function toGorseUserId(raw: string) {
  if (/^user_\d+$/.test(raw)) return raw;
  if (/^\d+$/.test(raw)) return `user_${raw}`;
  return raw;
}

// Chuan hoa book id ve format ma Gorse dung.
// Vi du: 3 hoac "3" -> "book_3", con "book_1" thi giu nguyen.
function normalizeItemId(raw: string | number) {
  if (typeof raw === 'number') return `book_${raw}`;
  if (/^\d+$/.test(String(raw))) return `book_${raw}`;
  return String(raw);
}

// Precision@K: trong K sach AI de xuat, co bao nhieu sach la dung.
// Vi du top 5 co 3 sach nam trong ground truth => Precision@5 = 3/5.
function precisionAtK(recommended: string[], relevant: Set<string>, k: number) {
  if (k <= 0) return 0;
  const topK = recommended.slice(0, k);
  const numRelevant = topK.filter(x => relevant.has(x)).length;
  return numRelevant / k;
}

// Recall@K: trong tat ca sach dung cua user, AI tim lai duoc bao nhieu sach trong top K.
// Vi du ground truth co 6 sach, top 5 tim duoc 3 sach dung => Recall@5 = 3/6.
function recallAtK(recommended: string[], relevant: Set<string>, k: number) {
  if (relevant.size === 0) return 0;
  const topK = recommended.slice(0, k);
  const numRelevant = topK.filter(x => relevant.has(x)).length;
  return numRelevant / relevant.size;
}

// DCG la diem xep hang: sach dung nam cang cao thi diem cang lon.
// Item dung o vi tri 1 co gia tri cao hon item dung o vi tri 5.
function dcgAtK(recommended: string[], relevant: Set<string>, k: number) {
  let dcg = 0;
  for (let i = 0; i < Math.min(k, recommended.length); i++) {
    if (relevant.has(recommended[i])) {
      dcg += 1 / Math.log2(i + 2);
    }
  }
  return dcg;
}

// IDCG la diem ly tuong neu cac sach dung deu nam o vi tri tot nhat.
// NDCG se lay DCG thuc te chia cho IDCG de ra diem tu 0 den 1.
function idcgAtK(relevantCount: number, k: number) {
  let idcg = 0;
  const n = Math.min(relevantCount, k);
  for (let i = 0; i < n; i++) {
    idcg += 1 / Math.log2(i + 2);
  }
  return idcg;
}

// NDCG@K: do chat luong thu tu sap xep cua recommendation.
// Dung sach thoi chua du, sach dung nen duoc xep cang cao cang tot.
function ndcgAtK(recommended: string[], relevant: Set<string>, k: number) {
  const dcg = dcgAtK(recommended, relevant, k);
  const idcg = idcgAtK(relevant.size, k);
  if (idcg === 0) return 0;
  return dcg / idcg;
}

// MRR: xem sach dung dau tien xuat hien o vi tri nao.
// Dung ngay vi tri 1 => 1.0, vi tri 2 => 0.5, vi tri 5 => 0.2.
function reciprocalRank(recommended: string[], relevant: Set<string>) {
  for (let i = 0; i < recommended.length; i++) {
    if (relevant.has(recommended[i])) {
      return 1 / (i + 1);
    }
  }
  return 0;
}

async function loadJson<T>(filePath: string): Promise<T> {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
  const raw = await fs.readFile(abs, 'utf8');
  return JSON.parse(raw) as T;
}

async function main() {
  // Lay cau hinh dau vao: file ground truth, file simulated, K va che do dry-run.
  const args = parseArgs();
  const groundTruthFile = (args.groundTruth as string) || 'scripts/test-data/recommendation-ground-truth.sample.json';
  const simulatedFile = (args.simulated as string) || 'scripts/test-data/recommendation-simulated-recs.sample.json';
  const k = Number((args.k as string) || 10);
  const topKsArg = (args.topKs as string) || '';
  const dryRun = !!(args.dryRun || args['dry-run'] || args.dryrun);

  const topKs = topKsArg ? topKsArg.split(',').map(s => Number(s.trim())).filter(Boolean) : [k];

  console.log(`[TestRec] groundTruth=${groundTruthFile} simulated=${simulatedFile} topKs=${topKs.join(',')} dryRun=${dryRun}`);

  // Ground truth la "dap an tham chieu":
  // moi user se co danh sach sach duoc xem la phu hop.
  const groundTruthRaw = await loadJson<GroundTruthMap>(groundTruthFile);

  // Chuan hoa toan bo user id va book id de so sanh cong bang.
  // Neu khong chuan hoa, "2" va "user_2" se bi coi la hai user khac nhau.
  const groundTruth: Record<string, Set<string>> = {};
  for (const [rawUser, items] of Object.entries(groundTruthRaw)) {
    const userId = toGorseUserId(rawUser);
    const itemSet = new Set<string>(items.map(i => normalizeItemId(i)));
    groundTruth[userId] = itemSet;
  }

  // Fetch recommendations (either from Gorse or simulated)
  let recsRaw: RecMap = {};

  if (dryRun) {
    // Dry-run: khong goi Gorse that, chi doc file recommendation mo phong.
    // Cach nay dung de demo/test nhanh khi chua can chay service AI.
    recsRaw = await loadJson<RecMap>(simulatedFile);
  } else {
    // Online mode: goi GorseService that de lay recommendation tu Gorse API.
    for (const userId of Object.keys(groundTruth)) {
      try {
        const recs = await GorseService.getRecommendations(userId, Math.max(...topKs));
        recsRaw[userId] = recs;
        // small delay to avoid hammering the API
        await new Promise(res => setTimeout(res, 100));
      } catch (error) {
        console.error(`[TestRec] Failed to fetch for ${userId}:`, error);
        recsRaw[userId] = [];
      }
    }
  }

  // Normalize recs
  // Chuan hoa recommendation ve cung format "user_x" va "book_x".
  const recsNormalized: Record<string, string[]> = {};
  for (const [rawUser, arr] of Object.entries(recsRaw)) {
    const userId = toGorseUserId(rawUser);
    recsNormalized[userId] = arr.map(i => normalizeItemId(i));
  }

  // Evaluate metrics
  // Voi moi gia tri K, tinh diem trung binh tren tat ca user.
  const metricsPerK: Record<number, { precision: number; recall: number; ndcg: number; mrr: number }> = {};
  for (const kVal of topKs) {

  //  chấm 5 quyển sách hoặc 3 quyển sách
    let precisions: number[] = [];
    let recalls: number[] = [];
    let ndcgs: number[] = [];
    let mrrs: number[] = [];

  
    for (const [userId, relevantSet] of Object.entries(groundTruth)) {
     
      const recs = recsNormalized[userId] || [];

  
      // p = Precision@K: trong K sach AI de xuat, co bao nhieu sach dung.
      const p = precisionAtK(recs, relevantSet, kVal);

      // r = Recall@K: trong tat ca sach dung cua user, AI tim lai duoc bao nhieu sach.
      const r = recallAtK(recs, relevantSet, kVal);

      // n = NDCG@K: sach dung co duoc xep o vi tri cao hay khong.
      const n = ndcgAtK(recs, relevantSet, kVal);

      // m = MRR: sach dung dau tien xuat hien som hay muon trong danh sach de xuat.
      const m = reciprocalRank(recs, relevantSet);

      // Luu diem tung user vao mang de lat nua tinh trung binh.
      precisions.push(p);
      recalls.push(r);
      ndcgs.push(n);
      mrrs.push(m);
    }

    // Sau khi cham diem xong tat ca user, lay trung binh.
    // Day la ket qua cuoi cung cho moi K, vi du K=3 hoac K=5.
    metricsPerK[kVal] = {
      precision: precisions.reduce((s, v) => s + v, 0) / (precisions.length || 1),
      recall: recalls.reduce((s, v) => s + v, 0) / (recalls.length || 1),
      ndcg: ndcgs.reduce((s, v) => s + v, 0) / (ndcgs.length || 1),
      mrr: mrrs.reduce((s, v) => s + v, 0) / (mrrs.length || 1),
    };
  }

  // Coverage: how many unique recommended items appeared divided by unique items in ground truth
  // Coverage cho biet AI co de xuat da dang khong, hay chi lap lai vai sach quen thuoc.
  const uniqueRecs = new Set<string>();
  for (const arr of Object.values(recsNormalized)) {
    arr.forEach(i => uniqueRecs.add(i));
  }
  const uniqueGT = new Set<string>();
  for (const s of Object.values(groundTruth)) {
    s.forEach(i => uniqueGT.add(i));
  }
  const coverage = uniqueGT.size === 0 ? 0 : uniqueRecs.size / uniqueGT.size;

  // Output summary
  // Phan nay in ket qua cuoi cung de bao cao/demo.
  console.log('\n=== Recommendation Evaluation Summary ===\n');
  for (const kVal of topKs) {
    const m = metricsPerK[kVal];
    console.log(`K=${kVal}: Precision@${kVal}=${(m.precision * 100).toFixed(2)}%  Recall@${kVal}=${(m.recall * 100).toFixed(2)}%  NDCG@${kVal}=${(m.ndcg * 100).toFixed(2)}%  MRR=${m.mrr.toFixed(4)}`);
  }
  console.log(`\nCoverage (unique recs / unique GT items): ${(coverage * 100).toFixed(2)}%`);
  console.log(`Users evaluated: ${Object.keys(groundTruth).length}`);
  console.log('==========================================\n');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

// Ví dụ:

// Ground truth: book_1, book_2, book_10
// AI đề xuất:  book_5, book_1, book_3, book_2
// K = 5
// Sách đúng AI tìm được:

// book_1, book_2
// Precision@5

// = số sách đúng trong top 5 / 5
// = 2 / 5
// = 40%
// Recall@5

// = số sách đúng trong top 5 / tổng số sách trong ground truth
// = 2 / 3
// = 66.67%
// MRR

// = 1 / vị trí sách đúng đầu tiên
// book_1 nằm vị trí 2
// = 1 / 2
// = 0.5
// NDCG@5

// Sách đúng ở vị trí 2 và 4.

// DCG = 1/log2(3) + 1/log2(5)
//     = 0.6309 + 0.4307
//     = 1.0616

// IDCG = điểm lý tưởng nếu 3 sách đúng nằm đầu
//      = 1/log2(2) + 1/log2(3) + 1/log2(4)
//      = 1 + 0.6309 + 0.5
//      = 2.1309

// NDCG = DCG / IDCG
//      = 1.0616 / 2.1309
//      = 49.82%