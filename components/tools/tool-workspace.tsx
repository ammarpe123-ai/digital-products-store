'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, ReactNode, InputHTMLAttributes, TextareaHTMLAttributes, ButtonHTMLAttributes } from 'react';
import type { ToolSlug } from '@/lib/tools/catalog';

function Panel({ children }: { children: ReactNode }) {
  return <div className="tool-panel">{children}</div>;
}
function Label({ children }: { children: ReactNode }) {
  return <label className="tool-label">{children}</label>;
}
function Field(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`tool-field ${props.className ?? ''}`} />;
}
function Area(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`tool-field tool-area ${props.className ?? ''}`} />;
}
function Action({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`tool-action ${props.className ?? ''}`}>{children}</button>;
}
function Result({ children }: { children: ReactNode }) {
  return <div className="tool-result">{children}</div>;
}
function fa(value: number) {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 }).format(value);
}
function downloadText(name: string, text: string, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function englishDigits(value: string) {
  return value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}
function parseCsv(input: string): string[][] {
  input = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charAt(i);
    if (ch === '"') {
      if (quoted && input.charAt(i + 1) === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      row.push(cell); cell = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && input.charAt(i + 1) === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (quoted) throw new Error('یک کوتیشن در فایل بسته نشده است.');
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function csvCell(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function ToolWorkspace({ slug }: { slug: ToolSlug }) {
  const [copied, setCopied] = useState(false);
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { downloadText('aurora-output.txt', value); }
  };

  if (slug === 'price-calculator') return <PriceCalculator />;
  if (slug === 'invoice-builder') return <InvoiceBuilder />;
  if (slug === 'product-copywriter') return <ProductCopywriter onCopy={copy} copied={copied} />;
  if (slug === 'instagram-content') return <InstagramContent onCopy={copy} copied={copied} />;
  if (slug === 'seo-audit') return <SeoAudit />;
  if (slug === 'image-compressor') return <ImageCompressor />;
  if (slug === 'csv-cleaner') return <CsvCleaner />;
  if (slug === 'utm-builder') return <UtmBuilder onCopy={copy} copied={copied} />;
  if (slug === 'stock-planner') return <StockPlanner />;
  return <PhoneNormalizer />;
}

function PriceCalculator() {
  const [purchase, setPurchase] = useState('250000');
  const [shipping, setShipping] = useState('30000');
  const [packaging, setPackaging] = useState('10000');
  const [ads, setAds] = useState('15000');
  const [commission, setCommission] = useState('5');
  const [margin, setMargin] = useState('25');
  const [discount, setDiscount] = useState('0');
  const n = (v: string) => Math.max(0, Number(v) || 0);
  const base = n(purchase) + n(shipping) + n(packaging) + n(ads);
  const fee = n(commission) / 100, target = n(margin) / 100, off = n(discount) / 100;
  const denominator = 1 - fee - target;
  const suggested = denominator > 0 ? base / denominator : 0;
  const listed = off < 1 ? suggested / (1 - off) : 0;
  const valid = base > 0 && denominator > 0 && off < 1;
  return <Panel>
    <div className="tool-grid-2">
      <div><Label>قیمت خرید کالا (تومان)</Label><Field type="number" min="0" value={purchase} onChange={e=>setPurchase(e.target.value)} /></div>
      <div><Label>هزینه ارسال (تومان)</Label><Field type="number" min="0" value={shipping} onChange={e=>setShipping(e.target.value)} /></div>
      <div><Label>بسته‌بندی (تومان)</Label><Field type="number" min="0" value={packaging} onChange={e=>setPackaging(e.target.value)} /></div>
      <div><Label>تبلیغات به‌ازای هر فروش (تومان)</Label><Field type="number" min="0" value={ads} onChange={e=>setAds(e.target.value)} /></div>
      <div><Label>کارمزد فروش (%)</Label><Field type="number" min="0" max="99" step=".1" value={commission} onChange={e=>setCommission(e.target.value)} /></div>
      <div><Label>حاشیه سود هدف (%)</Label><Field type="number" min="0" max="99" step=".1" value={margin} onChange={e=>setMargin(e.target.value)} /></div>
      <div><Label>تخفیف روی قیمت نهایی (%)</Label><Field type="number" min="0" max="99" step=".1" value={discount} onChange={e=>setDiscount(e.target.value)} /></div>
    </div>
    <Result>
      {valid ? <>
        <p>هزینه مستقیم هر فروش: <b>{fa(base)} تومان</b></p>
        <p>قیمت پیشنهادی برای حاشیه سود هدف: <strong>{fa(suggested)} تومان</strong></p>
        <p>قیمت درج‌شده با لحاظ تخفیف: <strong className="tool-highlight">{fa(listed)} تومان</strong></p>
        <p className="tool-hint">مدل محاسبه: کارمزد و حاشیه سود به‌صورت درصدی از قیمت فروش لحاظ شده‌اند. مالیات، مرجوعی و هزینه‌های ثابت باید جداگانه بررسی شوند.</p>
      </> : <p className="tool-error">مقادیر را بررسی کنید؛ مجموع درصد کارمزد و سود باید کمتر از ۱۰۰٪ و تخفیف کمتر از ۱۰۰٪ باشد.</p>}
    </Result>
  </Panel>;
}

function InvoiceBuilder() {
  const [seller,setSeller]=useState('نام کسب‌وکار');
  const [buyer,setBuyer]=useState('');
  const [number,setNumber]=useState('1001');
  const [rows,setRows]=useState('');
  const [note,setNote]=useState('با تشکر از خرید شما.');
  const parsed=useMemo(()=>{
    try {
      const items=parseCsv(rows).map((cells,index)=>{
        const name=(cells[0] ?? '').trim();
        const qtyText=englishDigits((cells[1] ?? '').trim());
        const priceText=englishDigits((cells[2] ?? '').trim());
        const qty=Number(qtyText), price=Number(priceText);
        if(!name && !qtyText && !priceText) return null;
        if(cells.length!==3 || !name || !Number.isFinite(qty) || qty<=0 || !Number.isFinite(price) || price<0) {
          throw new Error('ردیف ' + (index+1) + ' معتبر نیست؛ قالب هر ردیف باید نام کالا، تعداد و قیمت واحد باشد.');
        }
        return {name,qty,price};
      }).filter((item): item is {name:string;qty:number;price:number} => item!==null);
      return {items,error:''};
    } catch(error) {
      return {items:[] as {name:string;qty:number;price:number}[],error:error instanceof Error?error.message:'قالب اقلام فاکتور معتبر نیست.'};
    }
  },[rows]);
  const total=parsed.items.reduce((s,r)=>s+r.qty*r.price,0);
  return <Panel>
    <div className="tool-grid-2">
      <div><Label>نام فروشنده</Label><Field value={seller} onChange={e=>setSeller(e.target.value)} /></div>
      <div><Label>نام خریدار</Label><Field value={buyer} onChange={e=>setBuyer(e.target.value)} /></div>
      <div><Label>شماره فاکتور</Label><Field value={number} onChange={e=>setNumber(e.target.value)} /></div>
      <div><Label>توضیحات</Label><Field value={note} onChange={e=>setNote(e.target.value)} /></div>
    </div>
    <Label>اقلام، هر ردیف با قالب: نام کالا,تعداد,قیمت واحد به تومان</Label>
    <Area value={rows} onChange={e=>setRows(e.target.value)} placeholder={'کیف لپ‌تاپ,2,450000\n"کابل، شارژر",1,120000'} />
    {parsed.error&&<p className="tool-error" role="alert">{parsed.error}</p>}
    <Result>
      <div className="invoice-preview">
        <h3>{seller || 'فاکتور'}</h3><p>فاکتور شماره {number}</p><p>خریدار: {buyer || '—'}</p>
        <hr />
        {parsed.items.map((r,i)=><p key={i}>{r.name} — {fa(r.qty)} × {fa(r.price)} = {fa(r.qty*r.price)} تومان</p>)}
        <hr /><strong>جمع کل: {fa(total)} تومان</strong><p>{note}</p>
      </div>
    </Result>
    <div className="tool-actions"><Action disabled={!parsed.items.length||!!parsed.error} onClick={()=>window.print()}>چاپ / ذخیره PDF</Action><Action disabled={!parsed.items.length||!!parsed.error} className="tool-secondary" onClick={()=>downloadText('invoice.csv',['نام کالا,تعداد,قیمت واحد,جمع',...parsed.items.map(r=>[csvCell(r.name),r.qty,r.price,r.qty*r.price].join(','))].join('\n'),'text/csv;charset=utf-8')}>خروجی CSV</Action></div>
    <p className="tool-hint">این ابزار پیش‌فاکتور ساده می‌سازد و جایگزین صورتحساب رسمی سامانه مؤدیان یا مشاوره مالیاتی نیست. برای نام کالا دارای ویرگول از کوتیشن استفاده کنید.</p>
  </Panel>;
}

function ProductCopywriter({onCopy,copied}:{onCopy:(v:string)=>void;copied:boolean}) {
  const [name,setName]=useState('');
  const [features,setFeatures]=useState('');
  const [audience,setAudience]=useState('');
  const [tone,setTone]=useState('professional');
  const output=useMemo(()=>{
    const list=features.split('\n').map(x=>x.trim()).filter(Boolean);
    if(!name.trim()||!list.length)return 'برای تولید توضیحات، نام محصول و دست‌کم یک ویژگی واقعی وارد کنید.';
    const intro=tone==='friendly'?'یک انتخاب کاربردی برای شما: ':tone==='formal'?'معرفی محصول: ':'';
    const audienceLine=audience.trim()?'مخاطب پیشنهادی: '+audience.trim()+'\n\n':'';
    return intro+name+'\n\n'+audienceLine+'ویژگی‌ها:\n'+list.map(x=>'• '+x).join('\n')+'\n\nبرای تصمیم بهتر، مشخصات و شرایط استفاده را بررسی کنید. برای اطلاعات بیشتر با فروشنده تماس بگیرید.';
  },[name,features,audience,tone]);
  return <Panel>
    <Label>نام محصول</Label><Field value={name} placeholder="مثلاً کیف لپ‌تاپ" onChange={e=>setName(e.target.value)} />
    <Label>مخاطب هدف</Label><Field value={audience} placeholder="اختیاری" onChange={e=>setAudience(e.target.value)} />
    <Label>ویژگی‌ها (هر ویژگی در یک خط)</Label><Area value={features} placeholder="فقط ویژگی‌های واقعی محصول را وارد کنید..." onChange={e=>setFeatures(e.target.value)} />
    <Label>لحن</Label><select className="tool-field" value={tone} onChange={e=>setTone(e.target.value)}><option value="professional">حرفه‌ای</option><option value="friendly">صمیمی</option><option value="formal">رسمی</option></select>
    <Result><pre className="tool-pre">{output}</pre></Result>
    <Action onClick={()=>onCopy(output)}>{copied?'کپی شد':'کپی توضیحات'}</Action>
    <p className="tool-hint">متن بر اساس الگو ساخته می‌شود؛ ادعاهای محصول را قبل از انتشار راستی‌آزمایی کنید.</p>
  </Panel>;
}

function InstagramContent({onCopy,copied}:{onCopy:(v:string)=>void;copied:boolean}) {
  const [product,setProduct]=useState('');
  const [benefit,setBenefit]=useState('');
  const [goal,setGoal]=useState('sale');
  const [tone,setTone]=useState('warm');
  const [cta,setCta]=useState('برای سفارش پیام بدهید');
  const output=useMemo(()=>{
    if(!product.trim()||!benefit.trim())return 'نام محصول و مزیت واقعی آن را وارد کنید تا پیش‌نویس ساخته شود.';
    const opening=tone==='formal'?'معرفی محصول:':tone==='energetic'?'وقتشه انتخاب بهتری داشته باشی!':'یک پیشنهاد برای بررسی 🌿';
    const action=goal==='awareness'?'این پست را برای فردی که ممکن است به آن نیاز داشته باشد بفرست.':goal==='engagement'?'نظرت را در کامنت‌ها بنویس.':cta;
    return opening+'\n\n'+product+'\n'+benefit+'\n\n'+action+'\n\n#معرفی_محصول #فروشگاه_ایرانی';
  },[product,benefit,goal,tone,cta]);
  return <Panel>
    <Label>نام محصول / خدمت</Label><Field value={product} placeholder="نام واقعی محصول یا خدمت" onChange={e=>setProduct(e.target.value)} />
    <Label>مزیت واقعی محصول</Label><Area value={benefit} placeholder="مزیتی که واقعاً ارائه می‌کنید..." onChange={e=>setBenefit(e.target.value)} />
    <div className="tool-grid-2">
      <div><Label>هدف محتوا</Label><select className="tool-field" value={goal} onChange={e=>setGoal(e.target.value)}><option value="sale">فروش</option><option value="awareness">آگاهی از برند</option><option value="engagement">تعامل</option></select></div>
      <div><Label>لحن</Label><select className="tool-field" value={tone} onChange={e=>setTone(e.target.value)}><option value="warm">صمیمی</option><option value="formal">رسمی</option><option value="energetic">پرانرژی</option></select></div>
    </div>
    <Label>دعوت به اقدام</Label><Field value={cta} onChange={e=>setCta(e.target.value)} />
    <Result><pre className="tool-pre">{output}</pre></Result>
    <Action onClick={()=>onCopy(output)}>{copied?'کپی شد':'کپی کپشن'}</Action>
    <p className="tool-hint">این نسخه مولد الگو محور است و به سرویس هوش مصنوعی متصل نیست.</p>
  </Panel>;
}

function SeoAudit() {
  const [title,setTitle]=useState('');
  const [meta,setMeta]=useState('');
  const [h1,setH1]=useState('');
  const [keyword,setKeyword]=useState('');
  const [body,setBody]=useState('');
  const words=body.trim()?body.trim().split(/\s+/u):[];
  const checks=[
    {label:'عنوان صفحه',ok:title.length>=30&&title.length<=60,detail:`طول: ${title.length} کاراکتر؛ بازه پیشنهادی این ابزار ۳۰ تا ۶۰ است.`},
    {label:'توضیحات متا',ok:meta.length>=70&&meta.length<=160,detail:`طول: ${meta.length} کاراکتر؛ بازه پیشنهادی ۷۰ تا ۱۶۰ است.`},
    {label:'تیتر H1',ok:!!h1.trim(),detail:h1.trim()?'یک H1 وارد شده است.':'تیتر اصلی وارد نشده است.'},
    {label:'عبارت کلیدی',ok:!!keyword.trim()&&body.toLowerCase().includes(keyword.toLowerCase()),detail:keyword? 'بررسی حضور عبارت در متن.':'عبارت کلیدی مشخص نشده است.'},
    {label:'وجود محتوای متنی',ok:words.length>0,detail:`تعداد واژه‌ها: ${fa(words.length)}؛ طول متن به‌تنهایی معیار رتبه‌بندی گوگل نیست.`}
  ];
  return <Panel>
    <Label>عنوان صفحه (Title)</Label><Field value={title} onChange={e=>setTitle(e.target.value)} maxLength={100}/>
    <Label>توضیحات متا</Label><Area value={meta} onChange={e=>setMeta(e.target.value)} />
    <Label>تیتر اصلی H1</Label><Field value={h1} onChange={e=>setH1(e.target.value)} />
    <Label>عبارت کلیدی هدف</Label><Field value={keyword} onChange={e=>setKeyword(e.target.value)} />
    <Label>متن اصلی صفحه</Label><Area value={body} onChange={e=>setBody(e.target.value)} />
    <Result><h3>نتیجه بررسی اولیه</h3><p className="tool-score">{fa(checks.filter(c=>c.ok).length)} از {fa(checks.length)} شاخص</p>{checks.map(c=><p key={c.label} className={c.ok?'tool-ok':'tool-warn'}>{c.ok?'✓':'!'} {c.label}: {c.detail}</p>)}</Result>
    <p className="tool-hint">این بررسی فقط ورودی‌های شما را تحلیل می‌کند؛ رتبه گوگل، بک‌لینک، Core Web Vitals یا ایندکس را اندازه‌گیری نمی‌کند. طول‌های پیشنهادی تضمین رتبه نیستند.</p>
  </Panel>;
}

function ImageCompressor() {
  const [quality,setQuality]=useState(0.78);
  const [format,setFormat]=useState<'image/webp'|'image/jpeg'>('image/webp');
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<{url:string;name:string;size:number;original:number}|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{if(!result)return;return ()=>URL.revokeObjectURL(result.url);},[result]);
  const process=async(e:ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0]; if(!file)return;
    setError('');setResult(null);
    if(!file.type.startsWith('image/')){setError('فقط فایل تصویری انتخاب کنید.');return;}
    if(file.size>15*1024*1024){setError('حداکثر حجم ورودی ۱۵ مگابایت است.');return;}
    setBusy(true);
    try{
      const bitmap=await createImageBitmap(file);
      const max=2400,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error('امکان پردازش تصویر وجود ندارد.');
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('تبدیل تصویر ناموفق بود.')),format,quality));
      const url=URL.createObjectURL(blob);
      setResult({url,name:file.name.replace(/\.[^.]+$/,'')+(format==='image/webp'?'.webp':'.jpg'),size:blob.size,original:file.size});
    }catch(err){setError(err instanceof Error?err.message:'خطای پردازش تصویر.');}
    finally{setBusy(false);e.target.value='';}
  };
  return <Panel>
    <Label>انتخاب تصویر (حداکثر ۱۵ مگابایت)</Label><Field type="file" accept="image/*" onChange={process} />
    <div className="tool-grid-2">
      <div><Label>فرمت خروجی</Label><select className="tool-field" value={format} onChange={e=>setFormat(e.target.value as 'image/webp'|'image/jpeg')}><option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option></select></div>
      <div><Label>کیفیت: {Math.round(quality*100)}٪</Label><Field type="range" min=".35" max=".95" step=".05" value={quality} onChange={e=>setQuality(Number(e.target.value))}/></div>
    </div>
    {busy&&<p className="tool-hint">در حال پردازش تصویر در دستگاه شما...</p>}
    {error&&<p className="tool-error">{error}</p>}
    {result&&<Result><p>حجم اولیه: {fa(result.original/1024)} KB</p><p>حجم خروجی: {fa(result.size/1024)} KB</p><p>{(result.size<=result.original?'کاهش حجم: ':'افزایش حجم: ')}{fa(Math.abs((1-result.size/result.original)*100))}٪</p><a className="tool-action" href={result.url} download={result.name}>دریافت تصویر بهینه‌شده</a></Result>}
    <p className="tool-hint">تصویر در مرورگر پردازش می‌شود و به سرور ارسال نمی‌شود. نتیجه به تصویر، فرمت و مرورگر بستگی دارد.</p>
  </Panel>;
}

function CsvCleaner() {
  const [rows,setRows]=useState<string[][]>([]);
  const [header,setHeader]=useState(true);
  const [removeDuplicates,setRemoveDuplicates]=useState(true);
  const [removeBlank,setRemoveBlank]=useState(true);
  const [error,setError]=useState('');
  const [fileName,setFileName]=useState('cleaned.csv');
  const load=async(e:ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0];if(!file)return;
    if(file.size>5*1024*1024){setError('حداکثر حجم فایل ۵ مگابایت است.');return;}
    try{setRows(parseCsv(await file.text()));setFileName(file.name.replace(/\.csv$/i,'')+'-clean.csv');setError('');}
    catch(err){setError(err instanceof Error?err.message:'فایل CSV نامعتبر است.');}
  };
  const cleaned=useMemo(()=>{
    let data=rows.map(r=>r.map(c=>c.trim()));
    if(removeBlank)data=data.filter(r=>r.some(c=>c!==''));
    const first = header && data.length ? data[0] : undefined;
    let body = first ? data.slice(1) : data;
    if(removeDuplicates){
      const seen=new Set<string>();
      body=body.filter(r=>{const key=JSON.stringify(r);if(seen.has(key))return false;seen.add(key);return true;});
    }
    return first ? [first,...body] : body;
  },[rows,header,removeBlank,removeDuplicates]);
  const exportCsv=()=>downloadText(fileName,'\uFEFF'+cleaned.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv;charset=utf-8');
  return <Panel>
    <Label>بارگذاری CSV</Label><Field type="file" accept=".csv,text/csv" onChange={load}/>
    <label className="tool-check"><input type="checkbox" checked={header} onChange={e=>setHeader(e.target.checked)}/> ردیف اول عنوان ستون‌هاست</label>
    <label className="tool-check"><input type="checkbox" checked={removeBlank} onChange={e=>setRemoveBlank(e.target.checked)}/> حذف ردیف‌های خالی</label>
    <label className="tool-check"><input type="checkbox" checked={removeDuplicates} onChange={e=>setRemoveDuplicates(e.target.checked)}/> حذف ردیف‌های تکراری</label>
    {error&&<p className="tool-error">{error}</p>}
    <Result><p>ردیف اولیه: {fa(rows.length)}</p><p>ردیف خروجی: {fa(cleaned.length)}</p><p>ردیف حذف‌شده: {fa(rows.length-cleaned.length)}</p><div className="csv-preview">{cleaned.slice(0,6).map((r,i)=><p key={i}>{r.join(' | ')}</p>)}</div></Result>
    <Action disabled={!rows.length} onClick={exportCsv}>دانلود CSV پاک‌سازی‌شده</Action>
    <p className="tool-hint">{header?'ردیف عنوان حفظ می‌شود و در حذف موارد تکراری بررسی نمی‌شود.':'فایل بدون فرض عنوان ستون پردازش می‌شود.'} فایل Excel با فرمت XLSX در این نسخه پشتیبانی نمی‌شود.</p>
  </Panel>;
}

function UtmBuilder({onCopy,copied}:{onCopy:(v:string)=>void;copied:boolean}) {
  const [url,setUrl]=useState('https://example.ir/product');
  const [source,setSource]=useState('instagram');
  const [medium,setMedium]=useState('social');
  const [campaign,setCampaign]=useState('summer_sale');
  const [term,setTerm]=useState('');
  const [content,setContent]=useState('');
  let output='',error='';
  try{
    const parsed=new URL(url);
    if(!['http:','https:'].includes(parsed.protocol))throw new Error('فقط URL با http یا https مجاز است.');
    if(!source.trim()||!medium.trim()||!campaign.trim())throw new Error('منبع، رسانه و نام کمپین الزامی هستند.');
    parsed.searchParams.set('utm_source',source.trim());
    parsed.searchParams.set('utm_medium',medium.trim());
    parsed.searchParams.set('utm_campaign',campaign.trim());
    if(term.trim())parsed.searchParams.set('utm_term',term.trim());
    if(content.trim())parsed.searchParams.set('utm_content',content.trim());
    output=parsed.toString();
  }catch(e){error=e instanceof Error?e.message:'آدرس معتبر نیست.';}
  return <Panel>
    <Label>آدرس مقصد</Label><Field value={url} onChange={e=>setUrl(e.target.value)} dir="ltr"/>
    <div className="tool-grid-2">
      <div><Label>منبع (utm_source)</Label><Field value={source} onChange={e=>setSource(e.target.value)}/></div>
      <div><Label>رسانه (utm_medium)</Label><Field value={medium} onChange={e=>setMedium(e.target.value)}/></div>
      <div><Label>نام کمپین</Label><Field value={campaign} onChange={e=>setCampaign(e.target.value)}/></div>
      <div><Label>کلیدواژه (اختیاری)</Label><Field value={term} onChange={e=>setTerm(e.target.value)}/></div>
    </div>
    <Label>محتوای تبلیغ (اختیاری)</Label><Field value={content} onChange={e=>setContent(e.target.value)}/>
    <Result><div dir="ltr">{error||output}</div></Result>
    <Action disabled={!output||!!error} onClick={()=>onCopy(output)}>{copied?'کپی شد':'کپی لینک'}</Action>
  </Panel>;
}

function StockPlanner() {
  const [sales,setSales]=useState('8');
  const [lead,setLead]=useState('7');
  const [safety,setSafety]=useState('4');
  const [stock,setStock]=useState('120');
  const daily=Math.max(0,Number(sales)||0),days=Math.max(0,Number(lead)||0),buffer=Math.max(0,Number(safety)||0),current=Math.max(0,Number(stock)||0);
  const reorder=daily*(days+buffer),remaining=daily?current/daily:Infinity;
  return <Panel>
    <div className="tool-grid-2">
      <div><Label>میانگین فروش روزانه (عدد)</Label><Field type="number" min="0" value={sales} onChange={e=>setSales(e.target.value)}/></div>
      <div><Label>زمان تأمین کالا (روز)</Label><Field type="number" min="0" value={lead} onChange={e=>setLead(e.target.value)}/></div>
      <div><Label>ذخیره ایمن (روز)</Label><Field type="number" min="0" value={safety} onChange={e=>setSafety(e.target.value)}/></div>
      <div><Label>موجودی فعلی</Label><Field type="number" min="0" value={stock} onChange={e=>setStock(e.target.value)}/></div>
    </div>
    <Result><p>نقطه سفارش مجدد: <strong className="tool-highlight">{fa(reorder)} عدد</strong></p><p>موجودی فعلی: {fa(current)} عدد</p><p>زمان تقریبی اتمام: {Number.isFinite(remaining)?fa(remaining)+' روز':'نامشخص'}</p><p className={current<=reorder?'tool-error':'tool-ok'}>{current<=reorder?'زمان ثبت سفارش مجدد رسیده است.':'موجودی فعلی بالاتر از نقطه سفارش است.'}</p></Result>
    <p className="tool-hint">این برآورد بر اساس میانگین فروش ثابت است؛ نوسان تقاضا، تأخیر تأمین و فصلی‌بودن را جداگانه لحاظ کنید.</p>
  </Panel>;
}

function PhoneNormalizer() {
  const [input,setInput]=useState('');
  const lines=input.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const normalize=(raw:string)=>{
    let v=englishDigits(raw).replace(/[\s()-]/g,'');
    if(v.startsWith('0098'))v='+'+v.slice(2);
    if(v.startsWith('98')&&!v.startsWith('+'))v='+'+v;
    if(/^09\d{9}$/.test(v))v='+98'+v.slice(1);
    if(/^\+989\d{9}$/.test(v))return {value:v,ok:true};
    return {value:v,ok:false};
  };
  const results=lines.map(normalize);
  const output=results.map(r=>r.ok?r.value:'نامعتبر: '+r.value).join('\n');
  return <Panel>
    <Label>شماره‌ها را وارد کنید (هر شماره در یک خط)</Label>
    <Area value={input} onChange={e=>setInput(e.target.value)} placeholder={'09123456789\n+989123456789\n989123456789'}/>
    <Result><p>کل: {fa(results.length)}</p><p className="tool-ok">معتبر: {fa(results.filter(x=>x.ok).length)}</p><p className="tool-error">نامعتبر: {fa(results.filter(x=>!x.ok).length)}</p><pre className="tool-pre">{output}</pre></Result>
    <div className="tool-actions"><Action onClick={async()=>{const valid=results.filter(x=>x.ok).map(x=>x.value).join('\n');try{await navigator.clipboard.writeText(valid);}catch{downloadText('phones.txt',valid);}}}>کپی شماره‌های معتبر</Action><Action className="tool-secondary" onClick={()=>downloadText('phone-results.txt',output)}>دانلود گزارش</Action></div>
    <p className="tool-hint">اعتبارسنجی فقط ساختار شماره را بررسی می‌کند؛ مالکیت یا فعال بودن سیم‌کارت را تأیید نمی‌کند.</p>
  </Panel>;
}
