/* Hiên Nhà Bun — giao diện đời sống: thực đơn ăn uống, tủ thức ăn, bạn của Bun, sổ sức khỏe, tường ảnh */
(function () {
  'use strict';
  const B = window.B, U = B.util, $ = U.$, $$ = U.$$, esc = U.esc, ic = B.icon;
  const st = { tab: 'body', sel: null, reminded: false, form: false };
  const kg = (w) => (w || 1).toFixed(2).replace('.', ',') + ' kg';
  const need = (n) => `Còn thiếu ${n} xu. Hoàn thành thêm một việc là đủ.`;

  /* ---------- Thực đơn ăn, uống, vận động ---------- */
  function menu(kind) {
    const pop = $('#popover'), S = B.S;
    if (!pop.hidden && pop.dataset.kind === kind) { pop.hidden = true; return; }
    pop.dataset.kind = kind;
    if (kind === 'play') pop.innerHTML = `<h4>Vận động cùng Bun</h4><button class="pop-item" data-do="play"><span><strong>Chơi đùa</strong><small>Ném bóng hoặc chạy vòng quanh phòng</small></span></button><button class="pop-item" data-do="walk"><span><strong>Dắt Bun đi dạo</strong><small>Ra công viên gần nhà, muốn về lúc nào cũng được</small></span></button>`;
    else {
      const title = kind === 'food' ? 'Hôm nay Bun ăn gì?' : 'Bun uống gì?';
      const items = B.FOODS.filter((f) => f.kind === kind).map((f) => menuFoodHTML(f, S)).join('');
      pop.innerHTML = `<h4>${title}</h4>${items}<button class="pop-item" data-do="pantry"><span><small>Mua sẵn gói 5 phần trong Cửa tiệm rẻ hơn 10%</small></span>${ic('chevron')}</button>`;
    }
    pop.hidden = false;
  }
  function menuFoodHTML(food, state) {
    const count = B.pantry.count(food.id);
    const free = !count && state.coins < food.price && food.basic && (food.kind === 'drink' ? !state.day.freeWater : !state.day.freeMeal);
    let price = ic('coin') + food.price;
    if (count) price = 'còn ' + count;
    else if (free) price = 'Cứu trợ';
    return `<button class="pop-item" data-food="${food.id}"><span><strong>${food.name}</strong><small>${food.desc}</small></span><span class="price">${price}</span></button>`;
  }
  function feed(id) {
    const r = B.careActions.feed(id);
    if (!r.ok) {
      if (r.reason === 'full') { B.bun.say('Tớ no căng rồi, ăn nữa là tròn quay mất.', 3800); return; }
      if (r.reason === 'notThirsty') return B.bun.sayCat('notThirsty');
      if (r.reason === 'coins') B.ui.toast(need(r.need), { icon: 'coin' });
      return;
    }
    B.scene.updateBowls(); B.bun.feedAnim(r.drink ? 'water' : 'food'); renderChip();
    if (r.free) B.ui.toast(r.drink ? 'Ví đang trống nên bát nước hôm nay được tặng.' : 'Ví đang trống nên suất hạt cứu trợ hôm nay được tặng.', { icon: 'gift' });
    if (r.overfed) B.ui.toast('Bun đã quá no. Cho ăn thêm lúc này dễ làm Bun thừa cân.', { icon: 'scale', ms: 5500 });
    else if (r.treatsOver) B.ui.toast('Hôm nay Bun đã ăn hơn ba cái bánh thưởng. Ăn vặt nhiều sẽ ảnh hưởng vóc dáng.', { icon: 'scale', ms: 5500 });
  }
  function onPopover(e) {
    const d = e.target.closest('[data-do]');
    if (!d) return;
    $('#popover').hidden = true;
    if (d.dataset.do === 'pantry') return B.ui.openShop('pantry');
    if (d.dataset.do === 'play') { const r = B.careActions.play(); if (r.ok) { if (B.S.bun.stats.hunger < 50) { B.bun.say('Tớ hơi đói nên chơi không hăng lắm…', 3200); } return B.bun.playAnim(); } return r.reason === 'hungry' ? B.bun.say('Tớ đói quá, chơi không nổi… cho tớ ăn trước nha.', 4000) : B.bun.sayCat('tired'); }
    B.walk.start();
  }

  /* ---------- Cửa tiệm: thức ăn và bạn bè ---------- */
  function foodNutrition(food) {
    let details = '';
    if (food.hunger) details += `No +${food.hunger}`;
    if (food.thirst) details += `${food.hunger ? ' · ' : ''}Khát +${food.thirst}`;
    if (food.joy) details += ` · Vui +${food.joy}`;
    if (food.q) {
      let quality = 'thấp';
      if (food.q >= 1.1) quality = 'cao';
      else if (food.q >= 0.9) quality = 'đủ';
      details += ` · Dinh dưỡng ${quality}`;
    }
    return details;
  }
  function foodCardHTML(food) {
    let kind = 'Thức ăn';
    if (food.kind === 'drink') kind = 'Đồ uống';
    else if (food.treat) kind = 'Ăn vặt';
    const nutrition = foodNutrition(food);
    return `<div class="item"><span class="tag">${kind}</span><strong>${food.name}</strong><small>${food.desc}</small>
        <small>${nutrition}</small><span class="tags"><span>Trong tủ: ${B.pantry.count(food.id)}</span></span><div class="row"><button class="btn primary sm price-btn" data-buyfood="${food.id}" data-n="1">${ic('coin')}${food.price}</button><button class="btn soft sm" data-buyfood="${food.id}" data-n="5">5 phần · ${B.pantry.price(food.id, 5)}</button></div></div>`;
  }
  function friendCardHTML(definition, pets) {
    const pet = pets.find((candidate) => candidate.kind === definition.kind);
    const name = pet ? `<input type="text" class="f-txt on" maxlength="14" value="${esc(pet.name)}" data-petname="${pet.id}" aria-label="Tên của bạn này">` : `<strong>${definition.name}</strong>`;
    const action = pet
      ? `<span class="tags"><span>Với Bun: ${B.pets.bondName(pet.bond || 0)}</span></span>`
      : `<button class="btn primary sm price-btn" data-adopt="${definition.kind}">${ic('coin')}${definition.price}</button>`;
    const usage = pet ? 'using' : '';
    return `<div class="item ${usage}"><div class="thumb">${B.friends.thumb(definition.kind)}</div><span class="tag">${definition.trait}</span>${name}<small>${definition.desc}</small>${action}</div>`;
  }
  function shopTab(tab) {
    const S = B.S;
    if (tab === 'pantry') {
      const cards = B.FOODS.map(foodCardHTML).join('');
      return `<p class="hint" style="margin:0 0 10px">Mua sẵn để vào tủ, lúc cho ăn không phải trả thêm. Gói 5 phần rẻ hơn 10%.</p><div class="shop-grid">${cards}</div>`;
    }
    const cards = B.FRIENDS.map((definition) => friendCardHTML(definition, S.pets)).join('');
    return `<p class="hint" style="margin:0 0 10px">Mỗi người bạn có tính cách riêng, sống cùng phòng và tự chơi với Bun.</p><div class="shop-grid">${cards}</div>`;
  }
  function shopClick(e, draw) {
    const bf = e.target.closest('[data-buyfood]'), ad = e.target.closest('[data-adopt]');
    if (bf) { const r = B.pantry.buy(bf.dataset.buyfood, +bf.dataset.n); if (r.ok) { B.ui.toast(`Đã cất ${bf.dataset.n} phần ${B.food(bf.dataset.buyfood).name.toLowerCase()} vào tủ, hết ${r.cost} xu.`, { icon: 'food', ms: 3200 }); } else { B.ui.toast(need(r.need), { icon: 'coin' }); } draw(); return true; }
    if (ad) { const d = B.friendDef(ad.dataset.adopt), r = B.pets.adopt(d.kind); if (r.ok) { B.ui.toast(`<b>${d.name}</b> đã về sống cùng Bun.`, { icon: 'paw', ms: 6000 }); draw(); } else { B.ui.toast(need(r.need), { icon: 'coin' }); } return true; }
    return false;
  }
  function shopChange(e) { if (e.target.dataset?.petname) { B.pets.rename(e.target.dataset.petname, e.target.value); return true; } return false; }

  async function addPhotoFiles(files, replaceId, draw) {
    if (replaceId) await B.photos.replace(replaceId, files[0]);
    else {
      const added = await Promise.all(files.map((file) => B.photos.add(file)));
      st.sel = added.at(-1)?.id || st.sel;
    }
    if (!replaceId) B.mem.add({ key: 'first_photo', icon: 'frame', title: 'Tấm ảnh đầu tiên trên tường', text: 'Căn phòng của Bun giờ có thêm một kỷ niệm thật.' });
    draw();
  }

  /* ---------- Sổ sức khỏe ---------- */
  function spark() {
    const l = (B.S.bun.wlog || []).slice(-30);
    if (l.length < 2) return '<p class="empty">Biểu đồ cân nặng sẽ hiện sau vài ngày.</p>';
    const pts = l.map((p, i) => `${(i / (l.length - 1) * 280 + 10).toFixed(1)},${(70 - ((p.w - 1) / 2) * 60).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 300 80" class="spark" role="img" aria-label="Cân nặng ${l.length} ngày gần đây"><path d="M10,70 h280 M10,40 h280 M10,10 h280" stroke="#E8DAC1" stroke-width="1"/><polyline points="${pts}" fill="none" stroke="#DC8E43" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="292" y="13" font-size="9" text-anchor="end" fill="#8F7B66">3 kg</text><text x="292" y="68" font-size="9" text-anchor="end" fill="#8F7B66">1 kg</text></svg>`;
  }
  function healthHTML() {
    const tabs = [['body', 'Thể trạng'], ['care', 'Tiêm phòng và khám'], ['spend', 'Chi tiêu']];
    const buttons = tabs.map(([id, label]) => `<button data-htab="${id}" class="${st.tab === id ? 'on' : ''}">${label}</button>`).join('');
    const content = { body: () => bodyHTML(B.S), care: () => careHTML(B.time.today()), spend: () => spendHTML(B.S) };
    return `<div class="seg">${buttons}</div>${(content[st.tab] || content.spend)()}`;
  }
  function bodyHTML(S) {
    const b = S.bun, condition = B.nutri.condition(), health = B.nutri.health();
    const pos = U.clamp(((b.bcs || 4.5) - 1) / 8 * 100, 2, 98);
    let dietQuality = 'còn nghèo dinh dưỡng';
    if ((b.diet || 1) >= 1.08) dietQuality = 'rất tốt';
    else if ((b.diet || 1) >= 0.9) dietQuality = 'đủ chất';
    let stressText = 'Bun đang thư thái.';
    if ((b.stress || 0) > 65) stressText = 'Bun đang căng thẳng kéo dài. Nếu kéo dài, Bun sẽ gầy đi từ từ. Cho ăn đủ, vuốt ve, chơi và dắt đi dạo sẽ giúp Bun bình tĩnh lại.';
    else if ((b.stress || 0) > 35) stressText = 'Bun hơi căng thẳng vì ít được vui. Một buổi chơi hoặc đi dạo sẽ giúp ích.';
    return `<div class="cards three"><div class="card"><b>${kg(b.weight)}</b><span>Cân nặng trong trò chơi</span></div><div class="card"><b>${condition.label}</b><span>Thể trạng ${(b.bcs || 4.5).toFixed(1).replace('.', ',')}/9</span></div><div class="card"><b>${health}/100</b><span>Sức khỏe tổng quát</span></div></div>
      <div class="stress-row"><span class="f-lbl">Mức căng thẳng</span><div class="meter stress-meter" style="--v:${Math.round(b.stress || 0)}"><i></i></div><b>${Math.round(b.stress || 0)}/100</b></div>
      <p class="hint" style="margin:0 0 10px">${stressText}</p>
      <div class="bcs" aria-hidden="true"><i style="left:${pos}%"></i><span>Gầy</span><span>Cân đối</span><span>Thừa cân</span></div>
      <ul class="tips"><li>${ic('scale')}<span>${condition.tip}</span></li><li>${ic('food')}<span>Chất lượng bữa ăn gần đây: ${dietQuality}. Thức ăn dinh dưỡng giúp Bun lớn đều hơn, còn số lần cho ăn thì không làm Bun lớn nhanh hơn.</span></li>
        <li>${ic('paw')}<span>Hôm nay Bun đã đi dạo ${S.day.walks} lần và ăn ${S.day.treats} bánh thưởng.</span></li></ul>
      <h3 class="sec-title">Cân nặng theo ngày</h3>${spark()}
      <p class="hint">Cân nặng 1 đến 3 kg là thang đo riêng của trò chơi để thấy Bun lớn dần, không phải cân nặng khỏe mạnh của một ${B.species ? B.species().noun : 'chú cún'} thật. Trong trò chơi nước uống tốn xu, còn thú cưng thật luôn cần có nước sạch mọi lúc.</p>`;
  }
  // Ghi chú lịch phòng bệnh theo loài của Bun (không tự đặt lịch, chỉ giải thích và nhắc hỏi bác sĩ thú y)
  const AVA = '<a href="https://www.ava.com.au/policy/vaccination-of-dogs-and-cats" target="_blank" rel="noopener">Chính sách của AVA</a>';
  const CARE_NOTES = {
    cat: `<div class="note-box"><strong>Lịch tiêm không có một mẫu chung</strong><p>Hiệp hội Thú y Úc (AVA) xếp vắc-xin phòng giảm bạch cầu, herpes và calici (thường gộp thành mũi F3) là vắc-xin lõi cho mèo. Các mũi khác như bạch cầu mèo (FeLV) tùy vào việc mèo có ra ngoài hay không. Bác sĩ thú y quyết định lịch nhắc sau khi xét lối sống của từng con, nên ứng dụng không tự đặt lịch: bạn nhập ngày theo sổ tiêm và lời dặn của bác sĩ.</p>
        <p>${AVA}. Thông tin này không thay cho tư vấn của bác sĩ thú y.</p></div>`,
    rabbit: `<div class="note-box"><strong>Lịch tiêm của thỏ tùy nơi bạn sống</strong><p>Thỏ thường được tiêm phòng bệnh xuất huyết thỏ (RHDV). Ở những nơi có bệnh myxomatosis và có vắc-xin, bác sĩ có thể khuyên tiêm thêm mũi này. Lịch tiêm khác nhau theo từng nước, nên ứng dụng không tự đặt lịch: hãy hỏi bác sĩ thú y quen chữa thỏ và nhập ngày theo lời dặn.</p>
        <p>Thỏ cũng cần cỏ khô mỗi ngày để mài răng và được kiểm tra răng định kỳ. Thông tin này không thay cho tư vấn của bác sĩ thú y.</p></div>`,
    hedgehog: `<div class="note-box"><strong>Nhím kiểng thường không cần tiêm vắc-xin</strong><p>Điều quan trọng với nhím là khám định kỳ ở bác sĩ thú y quen chữa thú ngoại lai, giữ chuồng đủ ấm, cắt móng và theo dõi da, ve tai, răng và cân nặng. Bạn có thể dùng sổ này để ghi những lần khám và tẩy giun theo lời dặn của bác sĩ.</p>
        <p>Thông tin này không thay cho tư vấn của bác sĩ thú y.</p></div>`,
    snake: `<div class="note-box"><strong>Trăn hoàng gia không cần tiêm vắc-xin</strong><p>Trăn cần bể kính có một đầu ấm (khoảng 31 đến 33°C ở chỗ sưởi) và một đầu mát, độ ẩm vừa phải, hang trốn ở cả hai đầu và nước sạch. Trăn trưởng thành thường chỉ ăn mỗi tuần đến mỗi hai tuần một lần, bằng mồi rã đông. Nên khám ở bác sĩ thú y chữa bò sát, xét nghiệm phân tìm ký sinh trùng và để ý mỗi lần lột da: lột không trọn có thể là dấu hiệu bể quá khô.</p>
        <p>Thông tin này không thay cho tư vấn của bác sĩ thú y.</p></div>`,
    koala: `<div class="note-box"><strong>Koala ngoài đời không phải thú cưng</strong><p>Koala là động vật hoang dã được pháp luật Úc bảo vệ, chỉ sống ở vườn thú, trung tâm cứu hộ hoặc ngoài tự nhiên. Trong trò chơi, Bun koala sống trong một khu rừng nhỏ: ngủ rất nhiều (ngoài tự nhiên có thể tới 18 đến 22 giờ mỗi ngày), chỉ ăn lá bạch đàn và ít khi xuống đất. Sổ này dùng để ghi những lần khám của Bun trong trò chơi.</p>
        <p>Muốn giúp koala thật, bạn có thể tìm hiểu các tổ chức cứu hộ động vật hoang dã ở Úc.</p></div>`,
  };
  function careHTML(today) {
    const all = B.healthcare.list(), plan = all.filter((x) => x.status === 'planned').sort((a, b) => a.date < b.date ? -1 : 1), done = all.filter((x) => x.status === 'done').sort((a, b) => b.doneAt - a.doneAt);
    const plannedRows = plan.length ? `<ul class="hlist">${plan.map(careRowHTML).join('')}</ul>` : '<p class="empty">Chưa có lịch nào. Hãy thêm theo sổ tiêm và lời dặn của bác sĩ thú y.</p>';
    const doneRows = done.length ? `<ul class="hlist">${done.slice(0, 20).map(careRowHTML).join('')}</ul>` : '<p class="empty">Lịch sử sẽ hiện ở đây.</p>';
    return `<h3 class="sec-title" style="margin-top:0">Sắp tới</h3>${plannedRows}${healthFormHTML(today)}
      <h3 class="sec-title">Đã thực hiện</h3>${doneRows}
      ${CARE_NOTES[B.species ? B.species().id : 'dog'] || `<div class="note-box"><strong>Lịch tiêm không có một mẫu chung</strong><p>Theo RSPCA Australia, vắc-xin lõi cho chó phòng bệnh care, viêm gan truyền nhiễm và parvo (thường gộp thành mũi C3). Chó con thường tiêm mũi đầu lúc 6 đến 8 tuần tuổi, nhắc lại mỗi 2 đến 4 tuần cho tới ít nhất 16 tuần tuổi; chó trưởng thành tiêm nhắc mỗi 1 đến 3 năm tùy loại vắc-xin. Hiệp hội Thú y Úc (AVA) nêu rằng bác sĩ thú y quyết định lịch nhắc sau khi xét lối sống và nguy cơ của từng con. Vì vậy ứng dụng không tự đặt lịch: bạn nhập ngày theo sổ tiêm và lời dặn của bác sĩ.</p>
        <p><a href="https://kb.rspca.org.au/categories/companion-animals/dogs/caring-for-my-dog/what-vaccinations-should-my-dog-receive" target="_blank" rel="noopener">RSPCA Knowledgebase</a> · <a href="https://www.ava.com.au/policy/vaccination-of-dogs-and-cats" target="_blank" rel="noopener">Chính sách của AVA</a>. Thông tin này không thay cho tư vấn của bác sĩ thú y.</p></div>`}`;
  }
  function careRowHTML(item) {
    let statusClass = '', statusLabel = '';
    if (item.overdue) { statusClass = 'overdue'; statusLabel = ' · đã quá ngày'; }
    else if (item.soon) { statusClass = 'soon'; statusLabel = ' · sắp đến'; }
    const reminder = item.repeat ? ` · nhắc lại sau ${item.repeat} tháng` : '';
    const note = item.note ? `<small>${esc(item.note)}</small>` : '';
    let action = `<span class="hint" style="margin:0">${item.cost ? item.cost + ' xu' : ''}</span>`;
    if (item.status === 'planned') {
      const price = item.cost ? ic('coin') + item.cost : '';
      action = `<button class="btn primary sm price-btn" data-hdone="${item.id}">${price} Đã làm</button>`;
    }
    return `<li class="${statusClass}"><span class="mem-ic">${ic(B.HEALTH_KINDS[item.kind].icon)}</span><div><strong>${esc(item.name)}</strong><small>${B.HEALTH_KINDS[item.kind].label} · ${U.fmtDate(item.date)}${statusLabel}${reminder}</small>${note}</div>
      ${action}<button class="mini" data-hdel="${item.id}" aria-label="Xóa">${ic('trash')}</button></li>`;
  }
  function healthFormHTML(today) {
    if (!st.form) return `<button class="add-task" data-hadd>${ic('plus')}Thêm lịch tiêm, khám hoặc chải lông</button>`;
    const kinds = Object.keys(B.HEALTH_KINDS).map((kind) => `<option value="${kind}">${B.HEALTH_KINDS[kind].label}</option>`).join('');
    const vaccines = B.VACCINE_NAMES.map((name) => `<option value="${name}">`).join('');
    return `<form class="f-adv" data-hform style="margin-top:10px"><div class="f-line"><span class="f-lbl">Loại</span><select name="kind">${kinds}</select><label class="f-lbl" for="hDate">Ngày</label><input type="date" id="hDate" name="date" value="${today}"></div>
      <input type="text" name="name" class="f-txt on" maxlength="60" placeholder="Tên mũi tiêm hoặc nội dung khám" list="vacNames" aria-label="Tên"><datalist id="vacNames">${vaccines}</datalist>
      <div class="f-line"><label class="f-lbl" for="hRep">Nhắc lại sau (tháng)</label><input type="number" id="hRep" name="repeat" class="f-num on" min="0" max="36" value="0"><label class="f-lbl" for="hCost">Chi phí (xu)</label><input type="number" id="hCost" name="cost" class="f-num on" min="0" max="999" placeholder="mặc định"></div>
      <input type="text" name="note" class="f-txt on" maxlength="200" placeholder="Ghi chú, ví dụ tên phòng khám" aria-label="Ghi chú"><div class="row end" style="margin-top:0"><button type="button" class="btn ghost sm" data-hcancel>Hủy</button><button type="submit" class="btn primary sm">Lưu lịch</button></div></form>`;
  }
  function spendHTML(S) {
    const ledger = S.ledger.slice().reverse(), month = B.now() - 30 * 86400000;
    const names = { food: 'Thức ăn', drink: 'Đồ uống', vet: 'Sức khỏe', item: 'Nội thất', wear: 'Trang phục', house: 'Ngôi nhà', friend: 'Bạn bè' }, sum = {};
    ledger.filter((x) => x.at >= month).forEach((x) => (sum[x.type] = (sum[x.type] || 0) + x.amount));
    const total = Object.keys(sum).reduce((amount, key) => amount + sum[key], 0);
    const tagMarkup = Object.keys(sum).map((key) => `<span>${names[key] || key}: ${sum[key]} xu</span>`).join('');
    const rows = ledger.slice(0, 40).map((x) => `<li><div><strong>${esc(x.label)}</strong><small>${names[x.type] || ''} · ${U.fmtDateTime(x.at)}</small></div><span class="wallet">${ic('coin')}${x.amount}</span></li>`).join('');
    const tags = tagMarkup ? `<div class="tags">${tagMarkup}</div>` : '';
    const transactions = ledger.length ? `<ul class="hlist">${rows}</ul>` : '<p class="empty">Chưa có khoản chi nào được ghi lại.</p>';
    return `<div class="cards three"><div class="card"><b>${total}</b><span>Xu đã tiêu 30 ngày</span></div><div class="card"><b>${(sum.food || 0) + (sum.drink || 0)}</b><span>Ăn uống</span></div><div class="card"><b>${sum.vet || 0}</b><span>Chăm sóc sức khỏe</span></div></div>
      ${tags}<h3 class="sec-title">Giao dịch gần đây</h3>${transactions}`;
  }
  function openHealth(tab) {
    if (tab) st.tab = tab;
    const m = B.ui.modal({ title: `Sổ sức khỏe của ${esc(B.S.bun.name)}`, cls: 'wide' });
    const draw = () => m.render(healthHTML());
    draw();
    m.body.addEventListener('click', (e) => {
      const t = e.target, ht = t.closest('[data-htab]'), hd = t.closest('[data-hdone]'), hx = t.closest('[data-hdel]');
      if (ht) { st.tab = ht.dataset.htab; st.form = false; return draw(); }
      if (t.closest('[data-hadd]')) { st.form = true; return draw(); }
      if (t.closest('[data-hcancel]')) { st.form = false; return draw(); }
      if (hd) { const r = B.healthcare.done(hd.dataset.hdone); if (!r.ok) B.ui.toast(need(r.need) + ' Bạn cũng có thể sửa chi phí về 0.', { icon: 'coin', ms: 5500 }); else { B.ui.toast(r.next ? `Đã ghi nhận. Lần kế tiếp được hẹn vào ${U.fmtDate(r.next.date)}.` : 'Đã ghi vào sổ sức khỏe.', { icon: 'shield' }); if (!B.S.bun.away) B.bun.say('Tớ ngoan lắm đúng không?', 3600); } badge(); return draw(); }
      if (hx) { B.healthcare.remove(hx.dataset.hdel); badge(); return draw(); }
    });
    m.body.addEventListener('submit', (e) => {
      if (!e.target.matches('[data-hform]')) return;
      e.preventDefault();
      const f = new FormData(e.target);
      const name = f.get('name');
      if (f.get('kind') === 'vaccine' && (typeof name !== 'string' || !name.trim())) { e.target.querySelector('[name=name]').focus(); return; }
      B.healthcare.add({ kind: f.get('kind'), name: typeof name === 'string' ? name : '', date: f.get('date'), repeat: f.get('repeat'), cost: f.get('cost'), note: f.get('note') });
      st.form = false; badge(); draw();
    });
  }

  /* ---------- Tường ảnh ---------- */
  function openPhotos() {
    const L = B.scene.layout(), W = L.W;
    const m = B.ui.modal({ title: 'Tường ảnh', cls: 'wide', onClose() { B.store.save(); B.scene.build(); } });
    const guide = (x, w, y, h2, label) => `<div class="wall-guide" style="left:${(x / W * 100).toFixed(2)}%;width:${(w / W * 100).toFixed(2)}%;top:${U.clamp((y - 96) / 290 * 100, 0, 100).toFixed(1)}%;height:${(h2 / 290 * 100).toFixed(1)}%">${label}</div>`;
    const draw = () => {
      const S = B.S, sel = S.photos.find((p) => p.id === st.sel);
      // Nhãn theo chỗ ở: bể kính có đèn sưởi và hang, khu rừng có khoảng trời và lối mòn
      const lb = { terrarium: ['Đèn sưởi', 'Hang', 'Gờ vỏ bần', 'Gờ đá'], forest: ['Khoảng trời', 'Lối mòn', 'Cành cây', 'Gốc cây'] }[L.hab] || B.habitats?.info(L.hab)?.labels || ['Cửa sổ', 'Cửa', 'Kệ', 'Tranh treo'];
      const guides = [
        guide(L.win.x1 - 20, L.win.w + 40, L.win.top - 20, L.win.bot ? L.win.bot - L.win.top + 40 : 260, lb[0]),
        guide(L.door.x - 10, L.door.w + 20, L.door.top, 240, lb[1]),
        guide(L.shelf.cx - 95, 190, L.shelf.y - 40, 60, lb[2]),
        // Phòng của cún: khung tranh phía trên kệ gỗ; chỗ ở khác: góc bàn, gờ đá...
        L.hab === 'room' ? guide(L.shelf.cx - 80, 160, L.upper ? L.upper.y - 46 : 130, L.upper ? 100 : 60, lb[3]) : guide(L.desk.x, 150, 300, 90, lb[3]),
      ].join('');
      const photos = S.photos.map((photo) => photoHTML(photo, sel, W)).join('');
      const emptyWall = S.photos.length ? '' : '<p class="empty" style="position:absolute;inset:0;display:grid;place-items:center;margin:0">Bức tường còn trống. Thêm vài tấm ảnh của Bun nhé.</p>';
      const selection = photoSelectionHTML(sel, S.photos.length);
      m.render(`<div class="row" style="margin-bottom:10px"><button class="btn primary sm" data-padd>${ic('plus')}Thêm ảnh từ máy</button><span class="hint" style="margin:0">${S.photos.length}/${B.photos.MAX} ảnh · Kéo khung ảnh để đổi chỗ. Ảnh chỉ lưu trên máy này.</span></div>
        <div class="wall-ed" style="aspect-ratio:${W}/290">${guides}${photos}${emptyWall}</div>${selection}
        <input type="file" id="phFile" accept="image/*" multiple hidden>`);
    };
    draw();
    let drag = null, replaceId = null;
    m.body.addEventListener('pointerdown', (e) => {
      const ph = e.target.closest('.ph');
      if (!ph) return;
      const wall = ph.parentElement.getBoundingClientRect();
      drag = { id: ph.dataset.ph, el: ph, wall, moved: false };
      $$('.ph', m.body).forEach((x) => x.classList.toggle('sel', x === ph));
      try { ph.setPointerCapture(e.pointerId); } catch (error_) { /* bỏ qua */ }
      e.preventDefault();
    });
    m.body.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = B.S.photos.find((x) => x.id === drag.id);
      if (!p) return;
      p.x = +U.clamp((e.clientX - drag.wall.left) / drag.wall.width, 0.03, 0.97).toFixed(4);
      p.y = +U.clamp((e.clientY - drag.wall.top) / drag.wall.height, 0, 1).toFixed(4);
      drag.el.style.left = p.x * 100 + '%'; drag.el.style.top = p.y * 100 + '%'; drag.moved = true;
    });
    const endDrag = () => {
      if (!drag) return;
      const id = drag.id, changed = st.sel !== id;
      st.sel = id; drag = null; B.store.save();
      if (changed) draw();
    };
    m.body.addEventListener('pointerup', endDrag);
    m.body.addEventListener('pointercancel', endDrag);
    m.body.addEventListener('click', (e) => {
      const t = e.target, p = B.S.photos.find((x) => x.id === st.sel), sz = t.closest('[data-psize]');
      if (t.closest('[data-padd]')) { replaceId = null; $('#phFile', m.body).click(); return; }
      if (!p) return;
      if (sz) { p.size = sz.dataset.psize; B.store.save(); return draw(); }
      if (t.closest('[data-prep]')) { replaceId = p.id; $('#phFile', m.body).click(); return; }
      if (t.closest('[data-pdel]')) { B.photos.remove(p.id); st.sel = null; draw(); }
    });
    m.body.addEventListener('change', (e) => {
      const p = B.S.photos.find((x) => x.id === st.sel);
      if (e.target.id === 'phCap' && p) { p.caption = e.target.value.trim().slice(0, 26); B.store.save(); return; }
      if (e.target.id === 'phDate' && p) { p.date = e.target.value; B.store.save(); return; }
      if (e.target.id !== 'phFile') return;
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      addPhotoFiles(files, replaceId, draw).catch((err) => { B.ui.toast(esc(err.message || 'Không thêm được ảnh.'), { icon: 'x', ms: 6000 }); draw(); });
    });
  }
  function photoHTML(photo, selected, width) {
    const geometry = B.photos.place(photo, width), selectedClass = photo.id === selected?.id ? 'sel' : '';
    return `<div class="ph ${selectedClass}" data-ph="${photo.id}" style="left:${(photo.x * 100).toFixed(2)}%;top:${(photo.y * 100).toFixed(2)}%;width:${(geometry.w / width * 100).toFixed(2)}%;transform:translate(-50%,-50%) rotate(${photo.rot || 0}deg)"><img src="${B.photos.urls[photo.id] || ''}" alt="${esc(photo.caption || 'Ảnh trên tường')}" style="aspect-ratio:${photo.ar}" draggable="false"></div>`;
  }
  function photoSelectionHTML(photo, count) {
    if (!photo) return count ? '<p class="hint">Bấm vào một khung ảnh để đổi cỡ, thêm chú thích, đổi hoặc gỡ ảnh.</p>' : '';
    const sizes = [['s', 'Nhỏ'], ['m', 'Vừa'], ['l', 'Lớn']].map(([size, label]) => {
      const active = photo.size === size ? 'on' : '';
      return `<button class="pill ${active}" data-psize="${size}">${label}</button>`;
    }).join('');
    const caption = esc(photo.caption || ''), date = esc(photo.date || '');
    return `<div class="f-adv" style="margin-top:12px"><div class="f-line"><span class="f-lbl">Cỡ khung</span>${sizes}<span class="grow"></span><button class="btn soft sm" data-prep>Đổi ảnh khác</button><button class="btn ghost sm" data-pdel style="color:#C0483E">${ic('trash')}Gỡ xuống</button></div>
      <div class="f-line"><input type="text" class="f-txt on" id="phCap" maxlength="26" placeholder="Chú thích" value="${caption}" aria-label="Chú thích"><input type="date" id="phDate" value="${date}" aria-label="Ngày chụp"></div></div>`;
  }

  /* ---------- Chip cân nặng, nhắc lịch ---------- */
  function renderChip() {
    const c = $('#weightChip');
    if (!c || !B.S.bun) return;
    const cond = B.nutri.condition();
    c.innerHTML = `${ic('scale')}<span>${kg(B.S.bun.weight)} · ${cond.label}</span>`;
    c.classList.toggle('warn', cond.id !== 'ideal');
  }
  function badge() {
    const due = B.healthcare.due(), b = $('#btnHealth');
    if (b) b.classList.toggle('has-badge', due.length > 0);
    return due;
  }
  function tick() {
    B.nutri.logWeight(); renderChip();
    const due = badge();
    if (due.length && !st.reminded && !B.ui.state.modals.length && B.S.seenIntro) {
      st.reminded = true;
      const x = due[0];
      const dueNote = due.length > 1 ? ` Còn ${due.length - 1} lịch khác.` : '';
      const dueLabel = x.overdue ? 'Đã quá ngày' : 'Sắp đến lịch';
      B.ui.toast(`${dueLabel}: <b>${esc(x.name)}</b> (${U.fmtDate(x.date)}).${dueNote}`, { icon: 'shield', ms: 8000 });
    }
  }
  function init() {
    $('#btnHealth').innerHTML = ic('shield'); $('#btnPhotos').innerHTML = ic('frame');
    $('#btnHealth').addEventListener('click', () => openHealth());
    $('#btnPhotos').addEventListener('click', openPhotos);
    $('#weightChip').addEventListener('click', () => openHealth('body'));
    $('#popover').addEventListener('click', onPopover);
    $('#popover').addEventListener('click', (e) => B.pets.onMenu(e));
    B.on('change', renderChip);
    B.photos.init();
    setTimeout(tick, 4000);
    renderChip(); badge();
  }

  B.worldui = { init, tick, menu, feed, shopTab, shopClick, shopChange, openHealth, openPhotos, renderChip };
})();
