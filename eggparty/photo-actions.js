'use strict';

// 这个脚本直接随包交付。打开照片只显示可用按钮，两个操作各自需要一次真实点击。
{
  const saveButton = document.getElementById('save');
  const postButton = document.getElementById('post');
  const photoPanel = document.getElementById('photo');
  const picture = document.getElementById('picture');
  let current = null;
  let cooldown = 0;

  saveButton.addEventListener('click', function (event) {
    if (!event.isTrusted || document.hidden || photoPanel.hidden || saveButton.hidden || saveButton.disabled) return;
    const photo = current;
    const miniTool = window.xhs && window.xhs.miniTool;
    if (!photo || !miniTool || photo.version < 9420) return;

    saveButton.disabled = postButton.disabled = true;
    try {
      const filePath = picture.toDataURL('image/jpeg', 0.94);
      const unified = photo.version >= 9560 && typeof miniTool.saveMediaToPhotosAlbum === 'function';
      let request;
      if (unified) {
        request = window.xhs.miniTool.saveMediaToPhotosAlbum({
          items: [{ type: 'image', filePath: filePath }]
        });
      } else if (typeof miniTool.saveImageToPhotosAlbum === 'function') {
        request = window.xhs.miniTool.saveImageToPhotosAlbum({ filePath: filePath });
      } else {
        finishSave(photo, false);
        return;
      }
      // 请求已在点击期间发起。异步部分只处理结果，不重试或补写。
      photo.deadline(request, 30000).then(function (result) {
        const item = result && result.results && result.results[0];
        const ok = unified ? item && item.errCode === 0 : result && result.errMsg === 'saveImageToPhotosAlbum:ok';
        finishSave(photo, ok);
      }, function (error) {
        finishSave(photo, false, error);
      });
    } catch (error) {
      finishSave(photo, false, error);
    }
  });

  postButton.addEventListener('click', function (event) {
    if (!event.isTrusted || document.hidden || photoPanel.hidden || postButton.hidden || postButton.disabled) return;
    const photo = current;
    const miniTool = window.xhs && window.xhs.miniTool;
    if (!photo || photo.version < 9430 || !miniTool || typeof miniTool.postNote !== 'function') return;

    saveButton.disabled = postButton.disabled = true;
    try {
      const url = picture.toDataURL('image/jpeg', 0.94);
      const request = window.xhs.miniTool.postNote({
        pageType: 'photo_publish',
        mediaInfo: { image_resources: [{ url: url }] }
      });
      photo.deadline(request, 120000).then(function () {
        finishNote(photo, true);
      }, function () {
        finishNote(photo, false);
      });
    } catch (error) {
      finishNote(photo, false);
    }
  });

  function finishSave(photo, ok, error) {
    if (photo !== current) return;
    postButton.disabled = false;
    if (!ok) {
      saveButton.disabled = false;
      photo.notify(error && error.errCode === 20001 ? '未授权相册，可以截屏' : '没存成功，可以截屏');
      return;
    }
    saveButton.textContent = '已存图';
    cooldown = setTimeout(function () {
      cooldown = 0;
      saveButton.textContent = '存图';
      saveButton.disabled = postButton.disabled;
    }, 1200);
  }

  function finishNote(photo, ok) {
    if (photo !== current) return;
    postButton.disabled = false;
    saveButton.disabled = !!cooldown;
    if (!ok) photo.notify('可以返回继续捏');
  }

  window.photoActions = {
    open(version, notify, deadline) {
      current = { version, notify, deadline };
      const miniTool = window.xhs && window.xhs.miniTool;
      saveButton.hidden = !miniTool || !(
        (version >= 9560 && typeof miniTool.saveMediaToPhotosAlbum === 'function') ||
        (version >= 9420 && typeof miniTool.saveImageToPhotosAlbum === 'function')
      );
      postButton.hidden = !miniTool || version < 9430 || typeof miniTool.postNote !== 'function';
      document.getElementById('screenshot').hidden = !(saveButton.hidden && postButton.hidden);
    },
    close() {
      current = null;
      clearTimeout(cooldown);
      cooldown = 0;
      saveButton.textContent = '存图';
      saveButton.disabled = postButton.disabled = false;
    }
  };
}
