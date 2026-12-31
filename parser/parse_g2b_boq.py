#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
나의 입찰 — 나라장터 내역서·과업지시서 자동 파서 (parse_g2b_boq.py v1.6, 2026-12-31)
[v1.6] 피클 최종 요청 반영(재민): 내역·시방에 VG1·VG2 표기가 있는 PVC/내충격PVC는 반드시 VG1·VG2를 함께 기재(예: 내충격PVC(VG1), 내충격PVC(VG2), 내충격PVC(VG1, VG2), PVC(VG1)) — 품명·규격 및 같은 행 비고 열까지 탐지
[v1.5] 피클 실파일 점검 버그 2건 수정(재민):
       ① 재료비목록표 등 수량 없이 단가·금액만 있는 시트에서 금액(원)을 관 길이(m)로 오인하던 버그 수정(대야역 PE L=7,242km 오류 해결):
          SHEET_SKIP에 재료비·목록표·자재목록·가격조사 추가 + 시트별 머리글(수량 vs 단가·금액) 검사로 금액 전용 시트 차단 + 수량 열 고정 추출 + 단일 행 비정상 대량(m≥20만·km≥500·개≥10만) 가드
       ② 하수용 '내충격PVC단관' 등이 상수용 '내충격수도관(HIVP)'으로 오분류되던 버그 수정(역사문화유적 오류 해결):
          HIVP는 HIVP·HI-VP 또는 '내충격'+'수도' 동시 포함 시만 분류하고, 그 외 내충격PVC는 PVC로 분류
       ③ 보너스 버그 수정: 'PFP 피복강관'이 '강관' 규칙에 먼저 걸려 PFP로 분류되지 않던 순서 버그 수정('PFP'를 '강관' 앞으로 이동)
[v1.4] 관종에 '내충격수도관(HIVP)' 추가: 내충격수도관·HIVP·HI-VP·내충격 PVC 수도관을 PVC와 따로 표시(D13부터), '염화비닐관' 줄을 비닐로 오해해 건너뛰던 것 수정(클로드)
[v1.3] 정의된 이름(인쇄영역 등)이 깨진 xlsx를 openpyxl이 못 열던 오류 수정: 못 열면 엑셀 안의 시트 글자를 직접 읽음(클로드)
[v1.2] 자재 누락 보강: ① 기본 1회 실행 한도 40→100건 상향 ② 조달청 전용 .BID(Base64/ZIP/XML) 물량내역서 파싱 지원 추가
[v1.1] 실전 40건 점검 반영: ① 공고 첨부를 1번 파일만 받던 것 → 같은 공고의 첨부 1~10번을 모두 받아 내역서를 찾음
        ② 공고문 글에서만 읽은 공사범위는 [공사범위(공고문)]으로 따로 표시하고 '수동확인필요(내역서 없음)'로 남겨 7일 뒤 다시 시도
        ③ 청렴계약 같은 앞 문장·영문 줄 제거 ④ 자재 줄 없이 시공(접합·부설) 줄만 있는 관은 수량 대신 관경만 표시(접합 개소를 관 수량으로 오해하지 않게)

[하는 일]
  시공입찰 내역서(xlsx/xls/zip)와 설계용역 과업지시서(hwpx/hwp/pdf)를 읽어서
  - 시공: 관종(GRP맨홀·GRP관·유리섬유복합추진관·흄관·PE·내충격수도관(HIVP)·PVC·PFP·PC맨홀·덕타일주철관·강관), 관경, 수량(단위 그대로), 관급/사급, 추진·비굴착 구간
  - 설계: 용역(과업)기간, 예정공사비, 관로 관종·관경·연장
  을 원문에 적힌 그대로만 뽑아요. 원문에 없으면 쓰지 않아요(추측·빈말 금지).

[실행 방법]
  1) 시험(파일 직접 지정):   python3 parse_g2b_boq.py --files 내역서.zip 과업지시서.hwpx
  2) 매일 자동(시트 연동):   python3 parse_g2b_boq.py --run
     - 같은 폴더의 naraj_parser_config.json 에서 주소·토큰을 읽어요(코드에 토큰을 적지 않음).
       {"endpoint": "https://script.google.com/macros/s/.../exec", "token": "시트 스크립트 속성 PARSER_TOKEN 과 같은 값"}
     - 시트(naraj_code.gs v3.43 이상)에 '파싱할 목록'을 물어보고 → 첨부를 내려받아 → 결과를 빈 칸에만 넣어요.
  3) 시험 + 시트에 안 보내기:  python3 parse_g2b_boq.py --run --dry

[필요한 프로그램]  pip install requests openpyxl xlrd olefile pdfplumber
"""
import argparse
import base64
import html
import io
import json
import os
import re
import struct
import sys
import tempfile
import time
import xml.etree.ElementTree as ET
import zipfile
import zlib
from datetime import datetime

VERSION = '1.4'
HERE = os.path.dirname(os.path.abspath(__file__))
MAX_FILE_BYTES = 80 * 1024 * 1024
MAX_ZIP_DEPTH = 3

# ---------------------------------------------------------------------------
# 1. 파일 종류 알아내기
# ---------------------------------------------------------------------------

def sniff(path):
    """확장자보다 파일 내용(앞부분)을 믿어요."""
    with open(path, 'rb') as f:
        head = f.read(8)
    low = path.lower()
    if head.startswith(b'%PDF'):
        return 'pdf'
    if head.startswith(b'\xd0\xcf\x11\xe0'):
        try:
            import olefile
            ole = olefile.OleFileIO(path)
            if ole.exists('FileHeader') and ole.exists('BodyText'):
                return 'hwp'
            if ole.exists('Workbook') or ole.exists('Book'):
                return 'xls'
        except Exception:
            pass
        return 'xls' if low.endswith('.xls') else 'ole'
    if head.startswith(b'PK'):
        try:
            names = zipfile.ZipFile(path).namelist()
        except Exception:
            return 'broken'
        if any(n.startswith('xl/') for n in names):
            return 'xlsx'
        if any(n.startswith('Contents/section') for n in names):
            return 'hwpx'
        if any(n.startswith('word/') for n in names):
            return 'docx'
        return 'zip'
    if head[:5].lower() in (b'<!doc', b'<html') or head[:1] == b'<':
        if low.endswith('.bid'):
            return 'bid_xml'
        return 'html' if not low.endswith('.xml') else 'xml'
    if low.endswith('.bid'):
        try:
            with open(path, 'rb') as f:
                sample = re.sub(rb'\s+', b'', f.read(256))
            if sample and re.fullmatch(rb'[A-Za-z0-9+/=]+', sample):
                dec = base64.b64decode(sample[:64] + b'===')
                if dec.startswith(b'PK') or dec.lstrip().startswith(b'<'):
                    return 'bid_b64'
        except Exception:
            pass
    if low.endswith('.txt'):
        return 'txt'
    return 'unknown'


def zip_name(info):
    n = info.filename
    if info.flag_bits & 0x800 == 0:
        try:
            n = n.encode('cp437').decode('cp949')
        except Exception:
            pass
    return n


def expand(paths, workdir, depth=0):
    """zip은 풀어서 안쪽 파일 목록으로 바꿔요. 같은 이름의 xml·xlsx가 같이 있으면 xlsx만 써요."""
    out = []
    for p in paths:
        kind = sniff(p)
        if kind == 'bid_b64' and depth < MAX_ZIP_DEPTH:
            d = tempfile.mkdtemp(prefix='b', dir=workdir)
            try:
                raw_b64 = re.sub(rb'\s+', b'', open(p, 'rb').read())
                decoded = base64.b64decode(raw_b64)
                ext = '.zip' if decoded.startswith(b'PK') else '.xml'
                target = os.path.join(d, os.path.splitext(os.path.basename(p))[0] + ext)
                with open(target, 'wb') as f:
                    f.write(decoded)
                out.extend(expand([target], workdir, depth + 1))
            except Exception as e:
                out.append((p, 'broken', 'BID 복호화 실패: %s' % e))
            continue
        if kind == 'zip' and depth < MAX_ZIP_DEPTH:
            d = tempfile.mkdtemp(prefix='z', dir=workdir)
            inner = []
            try:
                z = zipfile.ZipFile(p)
                for info in z.infolist():
                    if info.is_dir() or info.file_size > MAX_FILE_BYTES:
                        continue
                    name = os.path.basename(zip_name(info)) or 'file'
                    target = os.path.join(d, name)
                    with open(target, 'wb') as f:
                        f.write(z.read(info))
                    inner.append(target)
            except Exception as e:
                out.append((p, 'broken', '압축 풀기 실패: %s' % e))
                continue
            bases = {os.path.splitext(os.path.basename(x))[0] for x in inner if x.lower().endswith(('.xlsx', '.xls'))}
            inner = [x for x in inner if not (x.lower().endswith('.xml') and os.path.splitext(os.path.basename(x))[0] in bases)]
            out.extend(expand(inner, workdir, depth + 1))
        else:
            out.append((p, kind, ''))
    return out

# ---------------------------------------------------------------------------
# 2. 글자·표 꺼내기
# ---------------------------------------------------------------------------

def text_hwpx(path):
    z = zipfile.ZipFile(path)
    names = sorted([n for n in z.namelist() if re.match(r'Contents/section\d+\.xml$', n)],
                   key=lambda n: int(re.findall(r'\d+', n)[0]))
    out = []
    for n in names:
        x = z.read(n).decode('utf-8', 'ignore')
        x = x.replace('</hp:p>', '</hp:p>\n')
        x = re.sub(r'<hp:tab[^>]*/>', '\t', x)
        parts = re.findall(r'<hp:t(?:\s[^>]*)?>(.*?)</hp:t>|(\n)', x, re.S)
        out.append(''.join(a or b for a, b in parts))
    return html.unescape(re.sub(r'<[^>]+>', '', '\n'.join(out)))


def text_hwp(path):
    import olefile
    ole = olefile.OleFileIO(path)
    hdr = ole.openstream('FileHeader').read()
    compressed = bool(hdr[36] & 1)
    if hdr[36] & 2:
        raise ValueError('암호가 걸린 한글 파일')
    secs = sorted([s for s in ole.listdir() if s[0] == 'BodyText'], key=lambda s: int(re.sub(r'\D', '', s[1]) or 0))
    out = []
    for s in secs:
        d = ole.openstream(s).read()
        if compressed:
            d = zlib.decompress(d, -15)
        i = 0
        while i + 4 <= len(d):
            h = struct.unpack('<I', d[i:i + 4])[0]
            tag, size = h & 0x3ff, (h >> 20) & 0xfff
            i += 4
            if size == 0xfff:
                size = struct.unpack('<I', d[i:i + 4])[0]
                i += 4
            rec = d[i:i + size]
            i += size
            if tag != 67:  # HWPTAG_PARA_TEXT
                continue
            t = rec.decode('utf-16le', 'ignore')
            buf, j = [], 0
            while j < len(t):
                c = ord(t[j])
                if c < 32:
                    if c in (10, 13):
                        buf.append('\n')
                    elif c == 9:
                        buf.append('\t')
                    if c in (1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23):
                        j += 8
                        continue
                else:
                    buf.append(t[j])
                j += 1
            out.append(''.join(buf) + '\n')
    return ''.join(out)


def text_pdf(path):
    """(글자, 쪽수, 글자 있는 쪽수)"""
    pages, filled, chunks = 0, 0, []
    try:
        import pdfplumber
        with pdfplumber.open(path) as pdf:
            for pg in pdf.pages:
                pages += 1
                t = pg.extract_text() or ''
                if len(t.strip()) > 40:
                    filled += 1
                chunks.append(t)
    except Exception:
        from pypdf import PdfReader
        r = PdfReader(path)
        for pg in r.pages:
            pages += 1
            t = pg.extract_text() or ''
            if len(t.strip()) > 40:
                filled += 1
            chunks.append(t)
    return '\n'.join(chunks), pages, filled


def text_docx(path):
    x = zipfile.ZipFile(path).read('word/document.xml').decode('utf-8', 'ignore')
    x = x.replace('</w:p>', '\n')
    return html.unescape(re.sub(r'<[^>]+>', '', x))


def rows_xlsx(path):
    import openpyxl
    import warnings
    warnings.filterwarnings('ignore')
    rows = []
    try:
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        for ws in wb.worksheets:
            for r in ws.iter_rows(values_only=True):
                rows.append((ws.title, list(r)))
    except Exception as e:
        # 정의된 이름·서식이 깨진 파일: 처음부터 다시, 시트 XML을 직접 읽음(중간까지 읽은 줄은 버려 중복 방지)
        print('  · openpyxl로 못 열어 직접 읽음:', os.path.basename(path), type(e).__name__, str(e)[:100], file=sys.stderr)
        rows = rows_xlsx_raw(path)
    for row in rows:
        yield row


def _ln(tag):
    return tag.rsplit('}', 1)[-1]


def _xl_text(el):
    """<si>/<is> 안의 글자만 모음(윗주 rPh는 뺌)."""
    out = []
    for ch in el:
        n = _ln(ch.tag)
        if n == 't':
            out.append(ch.text or '')
        elif n == 'r':
            out.extend(t.text or '' for t in ch if _ln(t.tag) == 't')
    return ''.join(out)


def rows_xlsx_raw(path):
    """openpyxl 없이 xlsx의 시트 이름·칸 값만 읽음. 정의된 이름·서식은 보지 않음."""
    out = []
    with zipfile.ZipFile(path) as z:
        names = {n.lstrip('/').lower(): n for n in z.namelist()}

        def member(target):
            t = target.replace('\\', '/')
            t = t.lstrip('/') if t.startswith('/') else 'xl/' + t
            return names.get(os.path.normpath(t).replace('\\', '/').lower())

        shared = []
        if 'xl/sharedstrings.xml' in names:
            with z.open(names['xl/sharedstrings.xml']) as f:
                for _, el in ET.iterparse(f):
                    if _ln(el.tag) == 'si':
                        shared.append(_xl_text(el))
                        el.clear()
        rels = {}
        for r in ET.fromstring(z.read(names['xl/_rels/workbook.xml.rels'])):
            if r.get('Type', '').endswith('/worksheet'):
                rels[r.get('Id')] = r.get('Target', '')
        for sh in ET.fromstring(z.read(names['xl/workbook.xml'])).iter():
            if _ln(sh.tag) != 'sheet':
                continue
            rid = next((v for k, v in sh.attrib.items() if k.endswith('}id')), None)
            m = member(rels[rid]) if rid in rels else None
            if not m:
                continue
            title = sh.get('name', '')
            with z.open(m) as f:
                for _, el in ET.iterparse(f):
                    if _ln(el.tag) != 'row':
                        continue
                    row = []
                    for c in el:
                        if _ln(c.tag) != 'c':
                            continue
                        col = 0
                        for a in re.match(r'[A-Za-z]*', c.get('r', '')).group(0).upper():
                            col = col * 26 + ord(a) - 64
                        while col and len(row) < col - 1:
                            row.append(None)
                        typ, val = c.get('t', 'n'), None
                        for x in c:
                            if _ln(x.tag) == 'is':
                                val = _xl_text(x)
                            elif _ln(x.tag) == 'v':
                                val = x.text
                        if val is not None and typ == 's':
                            val = shared[int(val)]
                        elif val is not None and typ == 'n':
                            try:
                                fv = float(val)
                                val = int(fv) if fv.is_integer() else fv
                            except (ValueError, OverflowError):
                                pass
                        row.append(val)
                    out.append((title, row))
                    el.clear()
    return out


def rows_xls(path):
    import xlrd
    b = xlrd.open_workbook(path)
    for sh in b.sheets():
        for i in range(sh.nrows):
            yield sh.name, sh.row_values(i)


def rows_xml_boq(path):
    """조달청 .BID / 내역서 XML에서 공종·품명·규격·단위·수량 행을 추출해요."""
    raw = open(path, 'rb').read()
    text = ''
    for enc in ('utf-8-sig', 'utf-8', 'cp949', 'euc-kr'):
        try:
            text = raw.decode(enc)
            break
        except Exception:
            continue
    if not text:
        text = raw.decode('utf-8', 'ignore')
    try:
        root = ET.fromstring(text.encode('utf-8'))
    except Exception:
        # XML 파싱 실패 시 태그 텍스트 줄 단위로 폴백
        plain = html.unescape(re.sub(r'<[^>]+>', ' ', text))
        for line in plain.splitlines():
            cols = [c.strip() for c in re.split(r'\t|\s{2,}', line) if c.strip()]
            if len(cols) >= 3:
                yield 'BID_XML', cols
        return
    for elem in root.iter():
        children = list(elem)
        if not children:
            continue
        leaf_vals = []
        has_nested = False
        for ch in children:
            if list(ch):
                has_nested = True
                break
            v = (ch.text or '').strip()
            if v:
                leaf_vals.append(v)
        if not has_nested and len(leaf_vals) >= 3:
            yield (elem.tag.split('}')[-1] or 'BID_XML'), leaf_vals

# ---------------------------------------------------------------------------
# 3. 관종 분류 규칙
# ---------------------------------------------------------------------------

SKIP_ROW = re.compile(r'철거|절단|하차|운반|준설|조사|세척|보수|CCTV|시험|깨기|기존|수밀\s*벨트|수밀\s*밸트|지수판|뚜껑|명판|사다리|키퍼|가시설|필름|(?<!염화)비닐|천막|타포린|안전\s*철책|휀스|펜스|우수받이|전선관|분기관|분기구|보호판|표시|차수|충전|그라우팅|양생|물푸기|배수설비|천공(?!.*추진)|폐기물|처리비|철판|라벨|PE\s*백|마대', re.I)
SHEET_SKIP = re.compile(r'일위|단가|산출|산근|집계|원가|노임|자재조서|^자재$|중기|경비|제비율|갑지|표지|결재|노무|재료비|목록표|자재\s*목록|가격\s*조사|견적\s*비교', re.I)

TYPES = [
    # (관종 이름, 판단 함수)
    ('유리섬유복합추진관', lambda s: re.search(r'추진', s) and re.search(r'GRP|유리섬유|FRP|복합', s, re.I)),
    ('흄관추진', lambda s: re.search(r'추진', s) and re.search(r'흄|원심력|철근\s*콘크리트', s)),
    ('GRP펌프장맨홀', lambda s: re.search(r'맨홀', s) and re.search(r'GRP|유리섬유|FRP', s, re.I) and re.search(r'펌프', s)),
    ('GRP맨홀', lambda s: re.search(r'맨홀', s) and re.search(r'GRP|유리섬유|FRP', s, re.I)),
    ('소형맨홀', lambda s: re.search(r'소형\s*맨홀', s)),
    ('PC맨홀', lambda s: re.search(r'맨홀', s) and re.search(r'PC|조립식|콘크리트|원형|일체형', s, re.I) and not re.search(r'펌프', s)),
    ('GRP관', lambda s: re.search(r'GRP|유리섬유\s*복합관|유리섬유\s*강화|FRP\s*관|FRP관', s, re.I)),
    ('흄관', lambda s: re.search(r'흄관|원심력\s*철근\s*콘크리트관|원심력\s*콘크리트관', s)),
    ('덕타일주철관', lambda s: re.search(r'덕타일|주철관|DCIP', s, re.I)),
    ('PFP', lambda s: re.search(r'PFP|폴리에틸렌\s*피복\s*강관|PE\s*피복\s*강관', s, re.I)),
    ('강관', lambda s: re.search(r'강관|STWW|도복장', s, re.I) and not re.search(r'백관|아연도', s)),
    ('내충격수도관(HIVP)', lambda s: re.search(r'(?<![A-Z])HI\s*-?\s*VP(?![A-Z])', s, re.I) or (re.search(r'내\s*충격', s) and re.search(r'수도', s) and not re.search(r'하수|오수|우수', s))),
    ('PVC', lambda s: re.search(r'PVC|폴리염화비닐|염화비닐관', s, re.I)),
    ('PE', lambda s: re.search(r'(?<![A-Z])PE(?![A-Z])|폴리에틸렌|HDPE|다중벽|이중벽', s, re.I)),
]
FITTING_RX = re.compile(r'이경|티(?![가-힣])|엘보|소켓|T형|곡관|캡|편락|레듀|리듀|플랜지|커넥터|고무링|볼트|접합제|받이|밴드|새들|부속|이음관|칼라|연결구|패킹|마개|플러그|맨홀\s*인버트|인버트')
MH_PART_SKIP = re.compile(r'상부\s*구체(?!\s*\+)|연직|중간\s*구체|기계실\s*구체|상판|슬래브|높이조절|조절링|사다리|지관|[,\s]S\d{3}\b|[,\s]H\s?\d{3,4}\b(?!.*하부)|[×xX*]\s*10\s*㎜')
MH_BOTTOM = re.compile(r'하부|[,\s]B\d{3}\b|일체형')
FILE_SKIP = re.compile(r'건축|전기|통신|조경|소방')
JACK_RX = re.compile(r'추진|비굴착|세미\s*실드|실드|압입|HDD|천공\s*추진|다각도\s*천공', re.I)
LABOR_RX = re.compile(r'부설|접합|설치|시공|추진공|굴진|공법')
UNIT_RX = re.compile(r'^(m|M|㎞|km|본|개소|개|EA|ea|조|식|SET|set|대|EA\.?)$')
LEN_UNITS = ('m', 'M', 'km', '㎞')


def pipe_type(s):
    for name, fn in TYPES:
        if fn(s):
            return name
    return None


def diameters(s, lo=50):
    out = []
    for m in re.finditer(r'(?:Ø|ø|φ|Φ|∅|D|DN|d|ID|OD)\s*=?\s*([\d,]{2,5})(?:\s*[~∼\-]\s*([\d,]{2,5}))?\s*(?:㎜|mm|MM)?', s):
        for g in (m.group(1), m.group(2)):
            if g:
                v = int(g.replace(',', ''))
                if lo <= v <= 3600:
                    out.append(v)
    if not out:
        for m in re.finditer(r'(?<![\d.])([\d,]{2,5})\s*(?:㎜|mm)', s):
            v = int(m.group(1).replace(',', ''))
            if lo <= v <= 3600:
                out.append(v)
    return out


def num(v):
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    t = str(v).strip().replace(',', '')
    if re.fullmatch(r'-?\d+(\.\d+)?', t):
        return float(t)
    return None


def fmt_qty(q):
    return ('{:,.0f}' if abs(q - round(q)) < 1e-6 else '{:,.1f}').format(q)

# ---------------------------------------------------------------------------
# 4. 내역서(표) 읽기
# ---------------------------------------------------------------------------

def parse_boq_rows(rows, file_label, items, jack, notes):
    """rows: (시트이름, [칸...]) 반복. 관 항목을 items 에 쌓아요."""
    supply_file = '관급' if re.search(r'관급', file_label) else ''
    section = ''
    used_sheets = set()
    cur_sheet = None
    sheet_skip_cost = False
    pending_cost_hdr = False
    qty_col = None
    price_cols = set()
    for sheet, r in rows:
        if SHEET_SKIP.search(sheet or ''):
            continue
        if sheet != cur_sheet:
            cur_sheet = sheet
            sheet_skip_cost = False
            pending_cost_hdr = False
            qty_col = None
            price_cols = set()
            section = ''
        if sheet_skip_cost:
            continue
        cells = ['' if c is None else (str(c).strip() if not isinstance(c, float) else c) for c in r]
        texts = [c for c in cells if isinstance(c, str) and c]
        if not texts:
            continue
        joined = ' '.join(texts)
        # v1.5: 표 머리글(1행·2행 병합 모두 대응) 판별로 수량 없는 금액/단가 전용 시트 차단 및 수량 열 고정
        hdr_norm = [re.sub(r'\s+', '', c) if isinstance(c, str) else '' for c in cells]
        u_cols = [i for i, h in enumerate(hdr_norm) if h == '단위']
        q_cols = [i for i, h in enumerate(hdr_norm) if re.fullmatch(r'(?:설계|도급|총)?수량|물량', h)]
        p_cols = [i for i, h in enumerate(hdr_norm) if re.search(r'단가|금액|재료비|노무비|경비|합계', h)]
        if pending_cost_hdr:
            if q_cols:
                pending_cost_hdr = False
                qty_col = q_cols[0]
                price_cols = (price_cols | set(p_cols)) - set(q_cols)
                continue
            elif p_cols and not any(isinstance(c, str) and UNIT_RX.match(c) for c in cells):
                price_cols |= set(p_cols)
                continue
            else:
                sheet_skip_cost = True
                continue
        if u_cols and (q_cols or p_cols):
            if p_cols and not q_cols:
                pending_cost_hdr = True
                price_cols = set(p_cols)
                continue
            if q_cols:
                qty_col = q_cols[0]
            price_cols = set(p_cols) - set(q_cols)
            continue
        # 구역 제목(관급자재 등) 기억
        if re.search(r'관급\s*자재|관급자재대|관급자재비', joined) and not any(num(c) for c in cells if not isinstance(c, str) or re.fullmatch(r'[\d,.]+', str(c))):
            section = '관급'
        elif re.match(r'^(▣|[ⅠⅡⅢⅣⅤ]\.|[A-Z]\.)', texts[0]) and not re.search(r'관급', joined):
            section = ''
        # 단위 칸 찾기 → 머리글 수량 열이 있으면 그 열만, 없으면 단가/금액 열 제외한 단위 바로 앞/뒤 숫자
        unit_idx = None
        for i, c in enumerate(cells):
            if isinstance(c, str) and UNIT_RX.match(c):
                unit_idx = i
                break
        if unit_idx is None:
            continue
        qty = None
        if qty_col is not None:
            if qty_col < len(cells) and qty_col != unit_idx:
                qv = num(cells[qty_col])
                if qv is not None and qv > 0:
                    qty = qv
        else:
            for k in (unit_idx - 1, unit_idx + 1):
                if 0 <= k < len(cells) and k not in price_cols:
                    qv = num(cells[k])
                    if qv is not None and qv > 0:
                        qty = qv
                        break
        if qty is None:
            continue
        unit = cells[unit_idx]
        # v1.5: 금액(원)이 수량으로 잘못 읽히는 비정상 대량 차단 가드
        if (unit in ('m', 'M') and qty >= 200000) or (unit in ('km', '㎞') and qty >= 500) or (unit not in LEN_UNITS and qty >= 100000):
            continue
        name_spec = ' '.join(c for c in cells[:unit_idx] if isinstance(c, str) and not re.fullmatch(r'[A-Z]?\d{4,}|일위대가|자재|표준시장단가|중기단가산출|노무|경비|[\d,.]+', c))
        if not name_spec:
            continue
        if JACK_RX.search(name_spec) and not re.search(r'추진\s*(?:구|기지|작업구|구간\s*복구)', name_spec):
            dia = diameters(name_spec)
            jack.append({'text': re.sub(r'\s+', ' ', name_spec)[:80], 'dia': dia, 'qty': qty, 'unit': unit, 'type': pipe_type(name_spec)})
        if SKIP_ROW.search(name_spec):
            continue
        t = pipe_type(name_spec)
        if not t:
            continue
        is_mh = '맨홀' in t
        if is_mh and MH_PART_SKIP.search(name_spec) and not MH_BOTTOM.search(name_spec):
            continue
        if not is_mh and FITTING_RX.search(name_spec) and not re.search(r'직관', name_spec):
            continue
        if is_mh and FITTING_RX.search(name_spec):
            continue
        dia = diameters(name_spec, 13 if 'HIVP' in t else 50)  # 내충격수도관은 D13~40도 씀
        if is_mh and dia:
            dia = [max(dia)]
        piece = None
        mlen = re.search(r'[*×xX]\s*(\d+(?:\.\d+)?)\s*m(?![m㎡²])', name_spec) or re.search(r'L\s*=\s*(\d+(?:\.\d+)?)\s*m(?![m㎡²])', name_spec)
        if mlen and unit in ('본', 'EA', 'ea', '개'):
            piece = float(mlen.group(1))
        if t == '강관' and dia and max(dia) < 80:
            continue
        is_labor = bool(LABOR_RX.search(name_spec))
        supply = supply_file or section or ('관급' if any(isinstance(c, str) and c == '관급' for c in cells) else '사급')
        row_txt = ' '.join(c for c in cells if isinstance(c, str))
        vg_list = sorted({'VG' + m for m in re.findall(r'(?<![A-Z0-9])VG\s*-?\s*([12])(?![0-9])', row_txt, re.I)}) if t == 'PVC' else []
        impact_pvc = bool(t == 'PVC' and re.search(r'내\s*충격', name_spec))
        items.append({'type': t, 'dia': dia, 'qty': qty, 'unit': unit, 'labor': is_labor, 'supply': supply, 'piece': piece,
                      'bottom': bool(is_mh and MH_BOTTOM.search(name_spec)), 'vg': vg_list, 'impact_pvc': impact_pvc})
        used_sheets.add(sheet)
    if used_sheets:
        notes.append('%s(%s)' % (os.path.basename(file_label)[:40], ','.join(sorted(used_sheets))[:30]))


def summarize_items(items, jack, has_gwan=False):
    """관종별로 묶어서 한 줄 태그를 만들어요.
    - 자재 줄(관급자재대 등)이 있으면 자재 줄만, 없으면 시공(부설·설치) 줄 수량을 써요.
    - 관: 단위가 m이면 그대로, '*6.0m'처럼 한 본 길이가 규격에 적혀 있으면 본 수 × 길이로 연장(m)을 계산해요.
    - 맨홀: 개수(하부구체 또는 설치 개소)."""
    by = {}
    for it in items:
        by.setdefault(it['type'], []).append(it)
    order = ['GRP맨홀', 'GRP펌프장맨홀', 'GRP관', '유리섬유복합추진관', 'PC맨홀', '소형맨홀', '흄관', '흄관추진', 'PE', '내충격수도관(HIVP)', 'PVC', 'PFP', '덕타일주철관', '강관']
    parts = []
    for t in order + [k for k in by if k not in order]:
        if t not in by:
            continue
        lst = by[t]
        mats = [x for x in lst if not x['labor']]
        use = mats or lst
        if '맨홀' in t:
            # 맨홀 개수: 하부구체(=맨홀 1개) 자재 줄 → 없으면 설치 개소 → 없으면 자재 줄
            bottoms = [x for x in mats if x.get('bottom')]
            labors = [x for x in lst if x['labor']]
            use = (mats or labors) if t.startswith('GRP') else (bottoms or labors or mats or lst)
        dias = sorted({d for x in lst for d in x['dia']})
        length, counts = 0.0, {}
        for x in use:
            u = x['unit']
            if u in ('m', 'M'):
                length += x['qty']
            elif u in ('km', '㎞'):
                length += x['qty'] * 1000
            elif x.get('piece'):
                length += x['qty'] * x['piece']
            else:
                uu = '개' if u in ('EA', 'ea', '개', '개소', '조') and '맨홀' in t else u
                counts[uu] = counts.get(uu, 0) + x['qty']
        sup = sorted({x['supply'] for x in (mats or use)})
        dtxt = ''
        if dias:
            dtxt = ' D%d' % dias[0] if len(dias) == 1 else ' D%d~%d' % (dias[0], dias[-1])
        q = []
        if length:
            q.append('L=%sm' % fmt_qty(length))
        labor_only = not any(not x['labor'] for x in use)
        if '맨홀' in t:
            q += ['%s%s' % (fmt_qty(v), '개소' if k == '개' else k) for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]
        elif labor_only and not length:
            if not dias:
                continue  # 관경도 수량도 없는 시공 줄(맨홀 연결부 등)은 관 항목으로 보지 않음
            q = []        # 접합·부설 개소/본 수는 관 수량이 아니므로 관경만 표시
        elif not length:
            q += ['%s%s' % (fmt_qty(v), k) for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]
        if any(not x['labor'] for x in use):
            stxt = '/'.join(sup)
        else:
            stxt = ('시공수량, ' if q else '시공 항목만, ') + ('관급자재 목록에 없음' if has_gwan else '자재 공급구분 미표기')
        label = t
        if t == 'PVC':
            vgs = sorted({v for x in lst for v in (x.get('vg') or [])})
            has_imp = any(x.get('impact_pvc') for x in lst)
            if vgs:
                label = ('내충격PVC' if has_imp else 'PVC') + '(' + ', '.join(vgs) + ')'
        parts.append(re.sub(r'\s+', ' ', '%s%s %s(%s)' % (label, dtxt, ' '.join(q), stxt)))
    jtxt = ''
    if jack:
        dias = sorted({d for j in jack for d in j['dia']})
        lens = sum(j['qty'] for j in jack if j['unit'] in LEN_UNITS)
        kinds = sorted({j['type'] for j in jack if j['type']})
        jtxt = '추진·비굴착 있음' + (' ' + ','.join(kinds) if kinds else ' (관종 미표기)') + \
               (' D%d~%d' % (dias[0], dias[-1]) if len(dias) > 1 else (' D%d' % dias[0] if dias else '')) + \
               (' L=%sm' % fmt_qty(lens) if lens else '')
    return parts, jtxt

# ---------------------------------------------------------------------------
# 5. 과업지시서·시방서(글) 읽기
# ---------------------------------------------------------------------------

def find_period(text):
    t = re.sub(r'[ \t]+', ' ', text)
    pats = [
        r'(?:용역|과업|계약)\s*기간\s*[:：은는]?\s*(?:은|는)?\s*(착수\s*일?\s*(?:로부터|부터)\s*[\d,]+\s*(?:개월|일)(?:\s*\(\s*[\d,]+\s*일\s*\))?)',
        r'(착수\s*일?\s*(?:로부터|부터)\s*[\d,]+\s*(?:개월|일)(?:\s*\(\s*[\d,]+\s*일\s*\))?)\s*(?:간|까지|이내|으로)',
        r'(?:용역|과업|계약)\s*기간\s*[:：]?\s*([\d,]+\s*(?:개월|일))',
        r'(?:용역|과업|계약)\s*기간\s*[:：]?\s*((?:20\d{2})\s*[.\-년]\s*\d{1,2}\s*[.\-월]\s*\d{1,2}\s*일?\s*[~∼\-]\s*(?:20\d{2})\s*[.\-년]\s*\d{1,2}\s*[.\-월]\s*\d{1,2}\s*일?)',
        r'(?:용역|과업|계약)\s*기간\s*[:：]?\s*([^\n]{0,30}?[~∼]\s*20\d{2}\s*[.\-년]\s*\d{1,2}\s*[.\-월]\s*\d{1,2}\s*일?)',
        r'(?:준공\s*(?:예정)?\s*일|납품\s*(?:예정)?\s*일|완료\s*(?:예정)?\s*일)\s*[:：]?\s*((?:20\d{2})\s*[.\-년]\s*\d{1,2}\s*[.\-월]\s*\d{1,2}\s*일?)',
    ]
    for p in pats:
        m = re.search(p, t)
        if m:
            v = re.sub(r'\s+', ' ', m.group(1)).strip()
            return v
    return ''


def period_days(p):
    m = re.search(r'\(\s*([\d,]+)\s*일\s*\)', p)
    if m:
        return int(m.group(1).replace(',', ''))
    m = re.search(r'([\d,]+)\s*개월', p)
    if m:
        return int(round(int(m.group(1).replace(',', '')) * 30.4))
    m = re.search(r'([\d,]+)\s*일', p)
    if m and '착수' in p:
        return int(m.group(1).replace(',', ''))
    return None


def find_cost(text):
    t = re.sub(r'\s+', ' ', text)
    m = re.search(r'((?:추정|예정|총|기본설계\s*)?공사비)\s*[:：]?\s*(?:약\s*)?([\d,]+(?:\.\d+)?)\s*(억\s*원|억|백만\s*원|백만|천\s*원|원)', t)
    if not m:
        return ''
    return '%s %s%s' % (m.group(1), m.group(2), m.group(3).replace(' ', ''))


def text_pipes(text):
    """'배수관로 신설 : D700mm, L=1.8km' 같은 줄에서 관종·관경·연장 문장을 원문 그대로 모아요."""
    out = []
    for line in re.split(r'[\n\r]+', text):
        s = re.sub(r'\s+', ' ', line).strip(' -·○◦•※∙ㆍ▪■□▶▷')
        if not re.search(r'[가-힣]', s):
            continue  # 영문 병기 줄 제외
        m = re.search(r'(공사\s*범위|공사\s*내용|사업\s*내용|과업\s*범위|사업\s*규모|공사\s*개요)', s)
        if m and m.start() > 0:
            s = s[m.start():]  # '본 계약은 국가계약법…' 같은 앞 문장 잘라냄
        if re.search(r'청렴계약|국가계약법|지방계약법|입찰참가자격', s) and not re.search(r'L\s*=', s):
            continue
        if len(s) < 6 or len(s) > 160:
            continue
        has_len = re.search(r'L\s*=\s*[\d,.]+\s*(?:㎞|km|m|M)', s)
        has_dia = diameters(s)
        has_pipe = re.search(r'관로|관거|관망|하수관|상수관|오수관|우수관|송수관|배수관|도수관|맨홀|추진|' + '|'.join(['GRP', 'PE', 'PVC', 'HI-?VP', '내충격', '흄관', '주철', '강관']), s, re.I)
        if has_pipe and (has_len or has_dia):
            if re.search(r'과업|용역비|범위|목적|제\d+조', s) and not has_len:
                continue
            out.append(s)
    seen, res = set(), []
    for s in out:
        k = (tuple(diameters(s)), tuple(re.findall(r'L\s*=\s*([\d,.]+)', s))) if diameters(s) or 'L=' in s.replace(' ', '') else re.sub(r'\W', '', s)
        if k not in seen:
            seen.add(k)
            res.append(s)
    return res[:10]

# ---------------------------------------------------------------------------
# 6. 한 건(여러 파일) 처리
# ---------------------------------------------------------------------------

def parse_bundle(paths, kind_hint=''):
    """paths: 내려받은 파일들. kind_hint: '시공' 또는 '설계'(모르면 빈칸)."""
    work = tempfile.mkdtemp(prefix='g2b')
    files = expand(paths, work)
    items, jack, notes, texts, problems, used = [], [], [], [], [], []
    scanned = 0
    for p, kind, err in files:
        label = os.path.basename(p)
        if err:
            problems.append(err)
            continue
        try:
            if kind in ('xlsx', 'xls') and FILE_SKIP.search(label) and len(files) > 1:
                continue
            if kind in ('xlsx', 'xls'):
                rows = rows_xlsx(p) if kind == 'xlsx' else rows_xls(p)
                before = len(items) + len(jack)
                parse_boq_rows(rows, label, items, jack, notes)
                used.append(label)
                if len(items) + len(jack) == before and kind_hint != '설계':
                    problems.append('%s: 관·맨홀 항목 없음' % label[:40])
            elif kind == 'hwpx':
                texts.append((label, text_hwpx(p))); used.append(label)
            elif kind == 'hwp':
                texts.append((label, text_hwp(p))); used.append(label)
            elif kind == 'docx':
                texts.append((label, text_docx(p))); used.append(label)
            elif kind == 'pdf':
                t, pages, filled = text_pdf(p)
                if pages and filled == 0:
                    scanned += 1
                    problems.append('%s: 스캔 이미지 PDF(글자 없음)' % label[:40])
                else:
                    texts.append((label, t)); used.append(label)
            elif kind == 'txt':
                texts.append((label, open(p, encoding='utf-8', errors='ignore').read())); used.append(label)
            elif kind == 'html':
                problems.append('%s: 파일 대신 웹페이지가 내려옴(로그인·만료 링크)' % label[:40])
            elif kind in ('bid_xml', 'xml'):
                before = len(items) + len(jack)
                parse_boq_rows(rows_xml_boq(p), label, items, jack, notes)
                if len(items) + len(jack) > before:
                    used.append(label)
                elif kind == 'bid_xml':
                    plain = html.unescape(re.sub(r'<[^>]+>', '\n', open(p, 'rb').read().decode('utf-8', 'ignore')))
                    if plain.strip():
                        texts.append((label, plain)); used.append(label)
            else:
                problems.append('%s: 읽을 수 없는 형식(%s)' % (label[:40], kind))
        except Exception as e:
            problems.append('%s: 읽기 실패(%s)' % (label[:40], str(e)[:60]))

    result = {'version': VERSION, 'files': used, 'problems': problems}
    has_gwan = any(x['supply'] == '관급' and not x['labor'] for x in items)
    parts, jtxt = summarize_items(items, jack, has_gwan)
    full_text = '\n'.join(t for _, t in texts)
    period = find_period(full_text) if full_text else ''
    if not period:
        for lab in [os.path.basename(x) for x in paths] + used:
            m = re.search(r'\((\d+\s*(?:개월|일))\)', lab)
            if m and re.search(r'과업|용역|지시', lab):
                period = '파일명 표기 ' + m.group(1)
                break
    cost = find_cost(full_text) if full_text else ''
    tpipes = text_pipes(full_text) if full_text else []
    if not parts and tpipes:
        for s in tpipes:
            if JACK_RX.search(s) and not jtxt:
                jtxt = '추진·비굴착 언급: ' + s[:80]

    tags = []
    text_only = False
    if parts:
        tags.append('[관종·관경] ' + ' / '.join(parts))
    elif tpipes:
        label = '[관종·관경] ' if kind_hint == '설계' else '[공사범위(공고문)] '
        tags.append(label + ' / '.join(tpipes[:5]))
        text_only = kind_hint != '설계'
    if jtxt:
        tags.append('[추진관] ' + jtxt)
    if period:
        tags.append('[용역기간] ' + period)
    if cost:
        tags.append('[예정공사비] ' + cost)

    result.update({
        'pipeTag': tags[0] if tags and tags[0].startswith(('[관종', '[공사범위')) else '',
        'jackTag': next((t for t in tags if t.startswith('[추진관]')), ''),
        'period': period,
        'periodDays': period_days(period) if period else None,
        'cost': cost,
        'tags': ' '.join(tags),
        'sheetsUsed': notes,
    })
    want_period = kind_hint == '설계'
    ok = bool(parts) if not want_period else bool(period)
    if not used and not problems:
        result['status'] = '원문미첨부'
    elif ok:
        result['status'] = '자동파싱완료'
    else:
        result['status'] = '수동확인필요'
        if text_only:
            problems.insert(0, '내역서 없음·공고문 공사범위만 읽음')
        elif not problems:
            problems.append('원문에서 %s을(를) 찾지 못함' % ('용역기간' if want_period else '관·맨홀 항목'))
    result['reason'] = '; '.join(problems)[:300]
    return result

# ---------------------------------------------------------------------------
# 7. 시트 연동(--run)
# ---------------------------------------------------------------------------

def load_config():
    cfg = {'endpoint': os.environ.get('NARAJ_PARSER_ENDPOINT', ''), 'token': os.environ.get('NARAJ_PARSER_TOKEN', '')}
    p = os.path.join(HERE, 'naraj_parser_config.json')
    if os.path.exists(p):
        with open(p, encoding='utf-8') as f:
            cfg.update({k: v for k, v in json.load(f).items() if v})
    if not cfg['endpoint'] or not cfg['token']:
        sys.exit('naraj_parser_config.json 에 endpoint(시트 웹앱 주소)와 token(PARSER_TOKEN)을 넣어 주세요.')
    return cfg


def call(cfg, action, **kw):
    import requests
    body = dict(kw, action=action, token=cfg['token'])
    r = requests.post(cfg['endpoint'], data=json.dumps(body, ensure_ascii=False).encode('utf-8'),
                      headers={'Content-Type': 'text/plain;charset=utf-8'}, timeout=120, allow_redirects=True)
    try:
        return r.json()
    except Exception:
        return {'ok': False, 'error': 'bad_response', 'desc': r.text[:200]}


def download(url, folder):
    import requests
    from urllib.parse import unquote
    h = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
         'Referer': 'https://www.g2b.go.kr/'}
    r = requests.get(url, headers=h, timeout=120, stream=True)
    r.raise_for_status()
    name = ''
    cd = r.headers.get('Content-Disposition', '')
    m = re.search(r"filename\*=UTF-8''([^;]+)", cd)
    if m:
        name = unquote(m.group(1))
    else:
        m = re.search(r'filename="?([^";]+)"?', cd)
        if m:
            raw = m.group(1)
            try:
                name = unquote(raw.encode('latin-1').decode('cp949'))
            except Exception:
                try:
                    name = unquote(raw.encode('latin-1').decode('utf-8'))
                except Exception:
                    name = unquote(raw)
    name = re.sub(r'[\\/:*?"<>|]', '_', name) or 'download.bin'
    path = os.path.join(folder, name)
    size = 0
    with open(path, 'wb') as f:
        for chunk in r.iter_content(65536):
            size += len(chunk)
            if size > MAX_FILE_BYTES:
                raise ValueError('파일이 너무 큼')
            f.write(chunk)
    return path


def expand_links(links):
    """나라장터 첨부 링크(fileSeq=1)만 있으면 같은 공고의 2~10번 첨부도 함께 받아요(내역서가 뒤 번호에 있는 경우가 많음)."""
    out = []
    for u in links:
        if u not in out:
            out.append(u)
        if re.search(r'UntyAtchFile/downloadFile\.do', u) and re.search(r'fileSeq=\d+', u):
            for n in range(1, 11):
                v = re.sub(r'fileSeq=\d+', 'fileSeq=%d' % n, u)
                if v not in out:
                    out.append(v)
    return out[:14]


def run(cfg, dry=False, limit=100):
    q = call(cfg, 'getParseQueue', limit=limit)
    if not q.get('ok'):
        sys.exit('목록 받기 실패: %s %s' % (q.get('error'), q.get('desc', '')))
    todo = q.get('items', [])
    print('[%s] 파싱할 건 %d개' % (datetime.now().strftime('%Y-%m-%d %H:%M'), len(todo)))
    done = 0
    for it in todo:
        bid, links, kind = it.get('bidNo', ''), [u for u in it.get('links', []) if u], it.get('kind', '')
        folder = tempfile.mkdtemp(prefix='dl')
        paths, dl_err = [], []
        links = expand_links(links)
        misses = 0
        for u in links:
            if misses >= 2 and 'fileSeq=' in u:
                continue  # 첨부 번호가 끝남
            try:
                p = download(u, folder)
                if sniff(p) in ('html', 'unknown') or os.path.getsize(p) < 200:
                    misses += 1
                    os.remove(p)
                    continue
                misses = 0
                paths.append(p)
                time.sleep(1.0)
            except Exception as e:
                misses += 1
                if 'fileSeq=1' in u or 'fileSeq=' not in u:
                    dl_err.append('내려받기 실패(%s)' % str(e)[:60])
        if not links:
            res = {'status': '원문미첨부', 'reason': '첨부 링크 없음', 'tags': ''}
        elif not paths:
            res = {'status': '수동확인필요', 'reason': '; '.join(dl_err), 'tags': ''}
        else:
            res = parse_bundle(paths, kind)
            if dl_err:
                res['reason'] = '; '.join([res.get('reason', '')] + dl_err).strip('; ')
        print(' -', bid, it.get('name', '')[:30], '→', res['status'], res.get('tags', '')[:120])
        if not dry:
            ans = call(cfg, 'updateParsedResult', bidNo=bid, tab=it.get('tab', ''), row=it.get('row'), result=res)
            if not ans.get('ok'):
                print('   시트 반영 실패:', ans.get('error'), ans.get('desc', ''))
            else:
                done += 1
    print('끝: %d건 반영' % done)


def main():
    ap = argparse.ArgumentParser(description='나라장터 내역서·과업지시서 자동 파서')
    ap.add_argument('--files', nargs='+', help='시험할 파일들(한 건으로 묶어 처리)')
    ap.add_argument('--each', action='store_true', help='--files 를 파일마다 따로 처리')
    ap.add_argument('--kind', default='', help="'시공' 또는 '설계'")
    ap.add_argument('--run', action='store_true', help='시트 연동 실행')
    ap.add_argument('--dry', action='store_true', help='시트에 보내지 않고 화면에만 표시')
    ap.add_argument('--limit', type=int, default=100)
    a = ap.parse_args()
    if a.files:
        groups = [[f] for f in a.files] if a.each else [a.files]
        for g in groups:
            res = parse_bundle(g, a.kind)
            print('=' * 70)
            print('파일:', ', '.join(os.path.basename(x) for x in g))
            print(json.dumps(res, ensure_ascii=False, indent=1))
    elif a.run:
        run(load_config(), dry=a.dry, limit=a.limit)
    else:
        ap.print_help()


if __name__ == '__main__':
    main()
