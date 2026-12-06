setInterval(function() {
  updatePhysics(0.016);
  drawChassis();
  updateUI();
  updateAudio();
  drawDyno();
}, 16);