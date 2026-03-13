(function(){
  const IMG_LIST = 'images.json';
  const STORAGE_KEY = 'image_ratings_v1';
  const GAS_URL = 'https://script.google.com/macros/s/AKfycbxoormJpr0-7uVFFtGJPX274ukhDzg4BeYncPWjyOpWB5K1B4oooA68FbHXphgyv0U/exec';

  let images = [];
  let index = 0;
  let ratings = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  let specialImage = localStorage.getItem('special_image') || null;

  const photo = document.getElementById('photo');
  const prevBtn = document.getElementById('prev');
  const nextBtn = document.getElementById('next');
  const bigNext = document.getElementById('bigNext');
  const status = document.getElementById('status');
  const progressFill = document.getElementById('progressFill');
  const progressLabel = document.getElementById('progressLabel');
  const startOverlay = document.getElementById('startOverlay');
  const raterNameInput = document.getElementById('raterNameInput');
  const startBtn = document.getElementById('startBtn');
  const raterNameLabel = document.getElementById('raterNameLabel');
  const completeOverlay = document.getElementById('completeOverlay');
  const exportAllBtn = document.getElementById('exportAll');
  const restartBtn = document.getElementById('restartBtn');

  let specialOverlay = null;
  let specialGrid = null;
  let specialConfirmBtn = null;
  let specialDetailOverlay = null;
  let specialDetailImg = null;
  let currentDetailSrc = null;

  async function loadImages(){
    // images.jsonの読み込みをやめて、固定の連番ファイル名を生成
    images = [];
    for (let i = 1; i <= 37; i++) {
      // 「画像/」フォルダのパスを追加
      images.push(`画像/Photo_Contest_${i}.jpeg`);
    }

    if(images.length===0){
      status.textContent = '画像フォルダが空です。`画像/`フォルダに画像を追加し、images.json を更新してください。';
    }
    render();
  }

  function showStartOverlay(show){
    if(!startOverlay) return;
    startOverlay.style.display = show ? 'flex' : 'none';
    startOverlay.setAttribute('aria-hidden', show ? 'false' : 'true');
    if(show){
      if(raterNameInput){
        raterNameInput.focus();
      }
    }
  }

  // パスワード入力画面の作成
  function createPasswordUI(){
    if(document.getElementById('passwordOverlay')) return;
    
    const style = document.createElement('style');
    style.textContent = `
      #passwordOverlay {
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: #000; z-index: 10000;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        color: #fff;
      }
      #passwordInput {
        padding: 10px; font-size: 1.5rem; text-align: center; width: 200px;
        margin: 20px 0; border-radius: 8px; border: 1px solid #444; background: #222; color: #fff;
      }
      #passwordBtn {
        padding: 10px 30px; font-size: 1.2rem; background: #ffd700; color: #000;
        border: none; border-radius: 30px; cursor: pointer; font-weight: bold;
      }
      #passError { color: #ff4444; margin-top: 10px; min-height: 20px; }
    `;
    document.head.appendChild(style);

    const div = document.createElement('div');
    div.id = 'passwordOverlay';
    div.innerHTML = `
      <h2>パスワードを入力</h2>
      <input type="tel" id="passwordInput" maxlength="4" placeholder="4桁の数字">
      <button id="passwordBtn">入室</button>
      <div id="passError"></div>
    `;
    document.body.appendChild(div);
    
    const input = div.querySelector('#passwordInput');
    const err = div.querySelector('#passError');
    
    const submit = () => {
      if(input.value === '0313'){
        sessionStorage.setItem('site_auth', 'true');
        div.remove();
        init(); // 認証成功したら初期化を再実行
      } else {
        err.textContent = 'パスワードが違います';
        input.value = '';
      }
    };
    div.querySelector('#passwordBtn').addEventListener('click', submit);
    input.addEventListener('keydown', e => { if(e.key === 'Enter') submit(); });
    input.focus();
  }

  function init(){
    // パスワード認証チェック
    if(sessionStorage.getItem('site_auth') !== 'true'){
      createPasswordUI();
      return;
    }
    const savedName = localStorage.getItem('rater_name');
    createSpecialSelectionUI();
    if(savedName){
      if(raterNameLabel) raterNameLabel.textContent = savedName;
      showStartOverlay(false);
      loadImages();
    } else {
      if(raterNameInput) raterNameInput.value = '';
      showStartOverlay(true);
      // do not load images until start
    }
  }

  function isAllRated(){
    if(!images || images.length===0) return false;
    for(const fname of images){
      const r = ratings[fname];
      if(!r) return false;
      if(!(r.composition>0 && r.color>0 && r.impression>0)) return false;
    }
    return true;
  }

  function showCompleteOverlay(show){
    if(!completeOverlay) return;
    completeOverlay.style.display = show ? 'flex' : 'none';
    completeOverlay.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function checkCompletion(){
    if(isAllRated()){
      if(!specialImage){
        // まだ特別点を選んでいない場合、選択画面を表示
        showSpecialSelectionOverlay(true);
      } else {
        // 選択済みなら完了画面を表示
        showCompleteOverlay(true);
        if(progressFill){ progressFill.style.width = '100%'; }
        if(progressLabel){ progressLabel.textContent = '100%完了'; }
      }
    }
  }

  function render(){
    if(images.length===0){
      photo.src = '';
      photo.alt = '画像がありません';
      status.textContent = '画像がありません';
      // 画像が無くても星は表示させる
    } else {
      const src = images[index];
      photo.src = src;
      photo.alt = src;
      status.textContent = `${index+1} / ${images.length} : ${src}`;
    }
    const src = images[index];
    photo.src = src;
    photo.alt = src;
    status.textContent = `${index+1} / ${images.length} : ${src}`;
    // progress bar
    if(progressFill){
      const pct = Math.round(((index+1)/images.length)*100);
      progressFill.style.width = pct + '%';
      if(progressLabel) progressLabel.textContent = `${pct}%完了`;
    }
    renderStarsForCurrent();
  }

  function renderStarsForCurrent(){
    const keyBase = images.length>0 ? images[index] : null;
    const saved = keyBase ? (ratings[keyBase] || {composition:0,color:0,impression:0}) : {composition:0,color:0,impression:0};
    document.querySelectorAll('.criterion').forEach(criterion=>{
      const key = criterion.dataset.key;
      const container = criterion.querySelector('.stars');
      container.innerHTML = '';
      const max = parseInt(container.dataset.max || '5',10);
      for(let i=1;i<=max;i++){
        const span = document.createElement('span');
        span.className = 'star' + (i<=saved[key] ? ' filled' : '');
        span.textContent = '★';
        span.dataset.value = i;
        span.addEventListener('click', ()=>{
          setRatingForCurrent(key, i);
        });
        span.addEventListener('mouseover', ()=>{
          highlight(container,i);
        });
        span.addEventListener('mouseout', ()=>{
          highlight(container, saved[key]);
        });
        container.appendChild(span);
      }
    });
  }

  function highlight(container,n){
    const stars = container.querySelectorAll('.star');
    stars.forEach(s=>{
      const v = parseInt(s.dataset.value,10);
      if(v<=n) s.classList.add('filled'); else s.classList.remove('filled');
    });
  }

  function setRatingForCurrent(key,value){
    const fname = images[index];
    ratings[fname] = ratings[fname] || {composition:0,color:0,impression:0};
    ratings[fname][key] = value;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
    renderStarsForCurrent();
    status.textContent = `保存済み — ${fname}`;
    // 評価が更新されたら完了判定
    checkCompletion();
  }

  prevBtn.addEventListener('click', ()=>{
    if(images.length===0) return;
    index = (index - 1 + images.length) % images.length;
    render();
  });
  nextBtn.addEventListener('click', ()=>{
    if(images.length===0) return;
    index = (index + 1) % images.length;
    render();
  });

  if(bigNext){
    bigNext.addEventListener('click', ()=>{
      nextBtn.click();
    });
  }

  if(startBtn){
    startBtn.addEventListener('click', ()=>{
      const name = (raterNameInput && raterNameInput.value || '').trim();
      if(!name){
        raterNameInput.focus();
        return;
      }
      localStorage.setItem('rater_name', name);
      if(raterNameLabel) raterNameLabel.textContent = name;
      showStartOverlay(false);
      loadImages();
    });
    raterNameInput && raterNameInput.addEventListener('keydown', (e)=>{
      if(e.key === 'Enter') startBtn.click();
    });
  }

  // 保存/エクスポートは存在すれば動作（古いUI向け）
  const saveBtn = document.getElementById('save');
  const exportBtn = document.getElementById('export');
  if(saveBtn){
    saveBtn.addEventListener('click', ()=>{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ratings));
      status.textContent = '全評価を保存しました（localStorage）。';
    });
  }
  if(exportBtn){
    exportBtn.textContent = 'シート送信';
    exportBtn.addEventListener('click', ()=>{
      sendToGoogleSheets();
    });
  }

  if(exportAllBtn){
    exportAllBtn.textContent = 'スプレッドシートに送信';
    exportAllBtn.addEventListener('click', ()=>{
      sendToGoogleSheets();
      // 完了画面は閉じない（任意）
    });
  }

  if(restartBtn){
    restartBtn.addEventListener('click', ()=>{
      // 名前を削除してスタート画面へ
      localStorage.removeItem('rater_name');
      localStorage.removeItem('special_image');
      specialImage = null;
      if(raterNameLabel) raterNameLabel.textContent = '';
      showCompleteOverlay(false);
      showStartOverlay(true);
      if(raterNameInput) raterNameInput.focus();
    });
  }

  function sendToGoogleSheets(){
    const rater = localStorage.getItem('rater_name') || '名無し';
    
    const payload = {
      rater: rater,
      ratings: ratings,
      special: specialImage
    };

    status.textContent = '送信中...';
    if(exportAllBtn) exportAllBtn.disabled = true;
    if(exportBtn) exportBtn.disabled = true; // 古いUI用のボタンも無効化
    if(restartBtn) restartBtn.disabled = true; // やり直しボタンも無効化

    fetch(GAS_URL, {
      method: 'POST',
      // GASのCORS対策のため、単純リクエスト(text/plain)として送り、GAS側でパースさせる
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    })
    .then(response => response.json())
    .then(data => {
      if(data.status === 'success'){
        status.textContent = '送信完了 (' + data.count + '件)';
        alert('スプレッドシートへの保存が完了しました！');
      } else {
        throw new Error(data.message || '不明なエラー');
      }
    })
    .catch(err => {
      console.error(err);
      status.textContent = '送信エラー';
      alert('送信に失敗しました: ' + err.message);
    })
    .finally(()=>{
      if(exportAllBtn) exportAllBtn.disabled = false;
      if(exportBtn) exportBtn.disabled = false; // ボタンを再度有効化
      if(restartBtn) restartBtn.disabled = false; // やり直しボタンも再度有効化
    });
  }

  window.addEventListener('keydown', (e)=>{
    if(e.key === 'ArrowLeft') prevBtn.click();
    if(e.key === 'ArrowRight') nextBtn.click();
  });

  // 特別点選択画面の作成と制御
  function createSpecialSelectionUI(){
    if(document.getElementById('specialOverlay')) return;

    // CSSを動的生成
    const style = document.createElement('style');
    style.textContent = `
      #specialOverlay {
        display: none;
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.92); z-index: 3000;
        flex-direction: column; align-items: center; justify-content: center;
        color: #fff;
      }
      #specialOverlay h2 { margin: 0 0 10px 0; font-size: 1.5rem; }
      #specialOverlay p { margin: 0 0 20px 0; color: #ccc; text-align: center; padding: 0 10px;}
      #specialGrid {
        display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
        gap: 10px; width: 90%; max-width: 800px; max-height: 60vh;
        overflow-y: auto; margin-bottom: 20px;
        padding: 10px; border: 1px solid #444; border-radius: 8px;
      }
      .special-img {
        width: 100%; aspect-ratio: 1; object-fit: cover;
        border: 4px solid transparent; border-radius: 4px; cursor: pointer;
        opacity: 0.6; transition: all 0.2s;
      }
      .special-img:hover { opacity: 1; transform: scale(1.05); }
      .special-img.selected {
        border-color: #ffd700; opacity: 1; box-shadow: 0 0 15px #ffd700;
      }
      #specialConfirmBtn {
        padding: 12px 40px; font-size: 1.1rem; background: #ffd700;
        color: #000; border: none; border-radius: 30px; cursor: pointer;
        font-weight: bold; transition: opacity 0.2s;
      }
      #specialConfirmBtn:disabled {
        background: #555; color: #888; cursor: not-allowed; opacity: 0.5;
      }
      #specialDetailOverlay {
        display: none;
        position: fixed; top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.95); z-index: 3100;
        flex-direction: column; align-items: center; justify-content: center;
      }
      #specialDetailImg {
        max-width: 90%; max-height: 70vh; object-fit: contain; margin-bottom: 20px;
      }
      .detail-btns { display: flex; gap: 20px; }
      .detail-btn { padding: 12px 30px; border-radius: 30px; border: none; font-weight: bold; cursor: pointer; font-size: 1rem; }
      .btn-back { background: #555; color: #fff; }
      .btn-decide { background: #ffd700; color: #000; }
    `;
    document.head.appendChild(style);

    // HTML要素生成
    const div = document.createElement('div');
    div.id = 'specialOverlay';
    div.innerHTML = `
      <h2>特別賞の選択</h2>
      <p>もっとも良いと思った写真を1つ選んでください</p>
      <div id="specialGrid"></div>
      <button id="specialConfirmBtn" disabled>決定</button>
    `;
    document.body.appendChild(div);

    const detailDiv = document.createElement('div');
    detailDiv.id = 'specialDetailOverlay';
    detailDiv.innerHTML = `
      <img id="specialDetailImg">
      <div class="detail-btns">
        <button class="detail-btn btn-back">戻る</button>
        <button class="detail-btn btn-decide">これにする</button>
      </div>
    `;
    document.body.appendChild(detailDiv);

    specialOverlay = div;
    specialGrid = div.querySelector('#specialGrid');
    specialConfirmBtn = div.querySelector('#specialConfirmBtn');

    specialConfirmBtn.addEventListener('click', ()=>{
      if(specialImage){
        localStorage.setItem('special_image', specialImage);
        showSpecialSelectionOverlay(false);
        checkCompletion(); // 保存後に完了判定を呼ぶと、今度は完了画面へ進む
      }
    });

    specialDetailOverlay = detailDiv;
    specialDetailImg = detailDiv.querySelector('#specialDetailImg');
    
    // 詳細画面のイベント
    detailDiv.querySelector('.btn-back').addEventListener('click', ()=>{
      specialDetailOverlay.style.display = 'none';
      currentDetailSrc = null;
    });
    
    detailDiv.querySelector('.btn-decide').addEventListener('click', ()=>{
      if(currentDetailSrc){
        specialImage = currentDetailSrc;
        localStorage.setItem('special_image', specialImage);
        specialDetailOverlay.style.display = 'none';
        showSpecialSelectionOverlay(false);
        checkCompletion();
      }
    });
  }

  function showSpecialSelectionOverlay(show){
    if(!specialOverlay) createSpecialSelectionUI();
    specialOverlay.style.display = show ? 'flex' : 'none';
    if(show) renderSpecialGrid();
  }

  function renderSpecialGrid(){
    if(!specialGrid) return;
    specialGrid.innerHTML = '';
    images.forEach(src => {
      const img = document.createElement('img');
      img.src = src;
      img.className = 'special-img';
      if(src === specialImage) img.classList.add('selected');
      img.addEventListener('click', ()=>{
        // クリックで拡大表示へ
        currentDetailSrc = src;
        if(specialDetailImg) specialDetailImg.src = src;
        if(specialDetailOverlay) specialDetailOverlay.style.display = 'flex';
      });
      specialGrid.appendChild(img);
    });
    updateSpecialGridSelection();
  }

  function updateSpecialGridSelection(){
    const imgs = specialGrid.querySelectorAll('.special-img');
    imgs.forEach(img => {
      if(img.getAttribute('src') === specialImage){
        img.classList.add('selected');
      } else {
        img.classList.remove('selected');
      }
    });
    specialConfirmBtn.disabled = !specialImage;
  }

  // 初期化: 名前があれば画像を読み込み、無ければスタート画面を表示
  init();
})();