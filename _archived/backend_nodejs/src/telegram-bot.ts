// DEPRECATED: This file is kept for backwards compatibility
// Use unified-telegram-bot.ts instead
//
// Run: npx ts-node src/unified-telegram-bot.ts
// PM2: pm2 start dist/unified-telegram-bot.js --name cita-bot

console.log('=========================================');
console.log('  DEPRECATED: Use unified-telegram-bot.ts');
console.log('=========================================');
console.log('');
console.log('This bot file is deprecated.');
console.log('Please use the unified bot instead:');
console.log('');
console.log('  npx ts-node src/unified-telegram-bot.ts');
console.log('');
console.log('Or for production:');
console.log('');
console.log('  pm2 start dist/unified-telegram-bot.js --name cita-bot');
console.log('');

// Re-export from unified bot to maintain backwards compatibility
import('./unified-telegram-bot');
