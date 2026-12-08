/**
 * SMB mount management service
 *
 * For system-level SMB mounts (recommended):
 *   mount.cifs //server/share /mnt/point -o username=user,password=pass
 *
 * For programmatic access without mounting, @paperspace/smb2 can be used.
 * This module provides both approaches based on platform support.
 */

const { execSync, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

class SMBManager {
  constructor() {
    this.mountBase = path.join(os.homedir(), '.media-center', 'mounts');
    if (!fs.existsSync(this.mountBase)) {
      fs.mkdirSync(this.mountBase, { recursive: true });
    }
  }

  /**
   * Mount an SMB share to a local directory
   * Uses system mount.cifs on Linux/Mac
   */
  async mount(source) {
    const { id, smb_host, smb_share, smb_username, smb_password } = source;
    if (!smb_host || !smb_share) {
      throw new Error('SMB host and share are required');
    }

    const mountPoint = path.join(this.mountBase, `source-${id}`);

    if (!fs.existsSync(mountPoint)) {
      fs.mkdirSync(mountPoint, { recursive: true });
    }

    // Check if already mounted
    if (this.isMounted(mountPoint)) {
      console.log(`[SMB] Already mounted: ${mountPoint}`);
      return mountPoint;
    }

    const platform = os.platform();

    try {
      if (platform === 'linux' || platform === 'darwin') {
        const opts = [`username=${smb_username || 'guest'}`];
        if (smb_password) opts.push(`password=${smb_password}`);
        opts.push('uid=1000,gid=1000,iocharset=utf8,vers=3.0');

        execSync(
          `mount -t cifs "//${smb_host}/${smb_share}" "${mountPoint}" -o "${opts.join(',')}"`,
          { timeout: 10000 }
        );
        console.log(`[SMB] Mounted //${smb_host}/${smb_share} -> ${mountPoint}`);
      } else if (platform === 'win32') {
        // On Windows, use net use
        const driveLetter = this._getNextDriveLetter();
        const fullPath = `\\\\${smb_host}\\${smb_share}`;
        let cmd = `net use ${driveLetter} "${fullPath}"`;
        if (smb_password && smb_username) {
          cmd += ` /user:${smb_username} "${smb_password}"`;
        }
        execSync(cmd, { timeout: 10000 });

        // Create junction point
        execSync(`mklink /J "${mountPoint}" "${driveLetter}"`, { timeout: 5000 });
        console.log(`[SMB] Mounted ${fullPath} -> ${mountPoint}`);
      } else {
        throw new Error(`Unsupported platform: ${platform}`);
      }
    } catch (err) {
      throw new Error(`SMB mount failed: ${err.message}`);
    }

    return mountPoint;
  }

  /**
   * Unmount an SMB share
   */
  async unmount(sourceId) {
    const mountPoint = path.join(this.mountBase, `source-${sourceId}`);

    if (!fs.existsSync(mountPoint)) return;

    try {
      const platform = os.platform();
      if (platform === 'linux' || platform === 'darwin') {
        execSync(`umount "${mountPoint}"`, { timeout: 5000 });
      } else if (platform === 'win32') {
        execSync(`net use "${mountPoint}" /delete`, { timeout: 5000 });
      }
      fs.rmdirSync(mountPoint);
      console.log(`[SMB] Unmounted source-${sourceId}`);
    } catch (err) {
      console.error(`[SMB] Unmount error: ${err.message}`);
    }
  }

  /**
   * Check if a path is mounted
   */
  isMounted(mountPoint) {
    try {
      const platform = os.platform();
      if (platform === 'linux' || platform === 'darwin') {
        const output = execSync('mount', { timeout: 3000 }).toString();
        return output.includes(mountPoint);
      } else if (platform === 'win32') {
        return fs.existsSync(mountPoint) && fs.readdirSync(mountPoint).length > 0;
      }
    } catch {
      return false;
    }
    return false;
  }

  /**
   * Get resolved path for a source (local or SMB-mounted)
   */
  async getSourcePath(source) {
    if (source.type === 'local') {
      return source.path;
    }
    return await this.mount(source);
  }

  /**
   * Windows: find next available drive letter
   */
  _getNextDriveLetter() {
    for (let i = 90; i >= 77; i--) { // Z: to M:
      const letter = String.fromCharCode(i) + ':';
      try {
        execSync(`net use ${letter} 2>nul`, { timeout: 2000 });
        // If we get here, the drive doesn't exist or errors
        return letter;
      } catch {
        // exists, try next
      }
    }
    throw new Error('No available drive letters');
  }
}

module.exports = new SMBManager();
