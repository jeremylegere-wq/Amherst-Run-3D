package com.amherstrun.game;

import android.content.Context;
import android.hardware.input.InputManager;
import android.os.Handler;
import android.os.Looper;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Arrays;

/** Android input events normalized to standard Web Gamepad indices. No Bluetooth
 * permission or pairing code: Android owns USB/Bluetooth input devices. */
public final class AndroidGamepad implements InputManager.InputDeviceListener {
    private static final int N=17;
    private static final int A=0,B=1,X=2,Y=3,LB=4,RB=5,LT=6,RT=7,SELECT=8,START=9,L3=10,R3=11,UP=12,DOWN=13,LEFT=14,RIGHT=15;
    private final InputManager manager;
    private int deviceId=-1;
    private String name="";
    private final float[] axes=new float[4], buttons=new float[N], keys=new float[N], analog=new float[N];
    private final long[] presses=new long[N];
    private boolean dirty=true, active=false;
    private String cached="{\"connected\":false}";

    AndroidGamepad(Context context){
        manager=(InputManager)context.getSystemService(Context.INPUT_SERVICE);
        if(manager!=null)manager.registerInputDeviceListener(this,new Handler(Looper.getMainLooper()));
    }
    private static boolean controller(InputDevice device){
        if(device==null||device.isVirtual())return false;
        int s=device.getSources();
        return (s&InputDevice.SOURCE_GAMEPAD)==InputDevice.SOURCE_GAMEPAD||(s&InputDevice.SOURCE_JOYSTICK)==InputDevice.SOURCE_JOYSTICK;
    }
    private synchronized void choose(){
        if(!active||manager==null){select(null);return;}
        if(controller(manager.getInputDevice(deviceId)))return;
        for(int id:manager.getInputDeviceIds()){
            InputDevice d=manager.getInputDevice(id);
            if(controller(d)){select(d);return;}
        }
        select(null);
    }
    private void select(InputDevice device){
        int id=device==null?-1:device.getId();
        if(id==deviceId)return;
        deviceId=id;name=device==null?"":device.getName();
        Arrays.fill(presses,0);clear();dirty=true;
    }
    private void clear(){
        Arrays.fill(axes,0);Arrays.fill(keys,0);Arrays.fill(analog,0);Arrays.fill(buttons,0);dirty=true;
    }
    synchronized void resume(){active=true;choose();clear();}
    synchronized void pause(){active=false;clear();}
    synchronized void release(){active=false;select(null);if(manager!=null)manager.unregisterInputDeviceListener(this);}
    synchronized void resetInput(){clear();}
    @Override public synchronized void onInputDeviceAdded(int id){choose();}
    @Override public synchronized void onInputDeviceRemoved(int id){if(id==deviceId){select(null);choose();}}
    @Override public synchronized void onInputDeviceChanged(int id){if(id==deviceId){select(null);choose();}}
    private static int index(int code){
        switch(code){
            case KeyEvent.KEYCODE_BUTTON_A:case KeyEvent.KEYCODE_BUTTON_1:return A;
            case KeyEvent.KEYCODE_BUTTON_B:case KeyEvent.KEYCODE_BUTTON_2:return B;
            case KeyEvent.KEYCODE_BUTTON_X:case KeyEvent.KEYCODE_BUTTON_3:return X;
            case KeyEvent.KEYCODE_BUTTON_Y:case KeyEvent.KEYCODE_BUTTON_4:return Y;
            case KeyEvent.KEYCODE_BUTTON_L1:case KeyEvent.KEYCODE_BUTTON_5:return LB;
            case KeyEvent.KEYCODE_BUTTON_R1:case KeyEvent.KEYCODE_BUTTON_6:return RB;
            case KeyEvent.KEYCODE_BUTTON_L2:case KeyEvent.KEYCODE_BUTTON_7:return LT;
            case KeyEvent.KEYCODE_BUTTON_R2:case KeyEvent.KEYCODE_BUTTON_8:return RT;
            case KeyEvent.KEYCODE_BUTTON_SELECT:case KeyEvent.KEYCODE_BUTTON_9:return SELECT;
            case KeyEvent.KEYCODE_BUTTON_START:case KeyEvent.KEYCODE_BUTTON_10:return START;
            case KeyEvent.KEYCODE_BUTTON_THUMBL:case KeyEvent.KEYCODE_BUTTON_11:return L3;
            case KeyEvent.KEYCODE_BUTTON_THUMBR:case KeyEvent.KEYCODE_BUTTON_12:return R3;
            case KeyEvent.KEYCODE_DPAD_UP:return UP;
            case KeyEvent.KEYCODE_DPAD_DOWN:return DOWN;
            case KeyEvent.KEYCODE_DPAD_LEFT:return LEFT;
            case KeyEvent.KEYCODE_DPAD_RIGHT:return RIGHT;
            case KeyEvent.KEYCODE_DPAD_CENTER:return A;
            default:return -1;
        }
    }
    private void combine(int i){
        float next=(i==LT||i==RT)&&analog[i]>0?analog[i]:Math.max(keys[i],analog[i]);
        if(next>.5f&&buttons[i]<=.5f)presses[i]++;
        if(next!=buttons[i]){buttons[i]=next;dirty=true;}
    }
    synchronized boolean key(KeyEvent event){
        int i=index(event.getKeyCode());
        if(i<0||!controller(event.getDevice()))return false;
        if(!active)return true;
        choose();
        // A deliberate key press can switch the single active player to a newly used pad.
        if(event.getDeviceId()!=deviceId){if(event.getAction()==KeyEvent.ACTION_DOWN&&event.getRepeatCount()==0)select(event.getDevice());else return true;}
        if(event.getAction()==KeyEvent.ACTION_DOWN||event.getAction()==KeyEvent.ACTION_UP){
            keys[i]=event.getAction()==KeyEvent.ACTION_DOWN?1:0;combine(i);
        }
        return true;
    }
    private static InputDevice.MotionRange range(InputDevice device,int axis,int source){
        InputDevice.MotionRange r=device.getMotionRange(axis,source);
        return r!=null?r:device.getMotionRange(axis);
    }
    private static float stick(MotionEvent e,InputDevice d,int axis){
        InputDevice.MotionRange r=range(d,axis,e.getSource());
        if(r==null)return 0;
        float value=e.getAxisValue(axis);
        if(!Float.isFinite(value)||Math.abs(value)<=r.getFlat())return 0;
        float extent=value>=0?r.getMax():-r.getMin();
        return extent>0?Math.max(-1,Math.min(1,value/extent)):0;
    }
    private static float trigger(MotionEvent e,InputDevice d,int... axes){
        float result=0;
        for(int axis:axes){
            InputDevice.MotionRange r=range(d,axis,e.getSource());
            if(r==null||r.getMax()<=r.getMin())continue;
            float v=e.getAxisValue(axis);
            if(!Float.isFinite(v))continue;
            float normalized=(v-r.getMin())/(r.getMax()-r.getMin());
            if(normalized<=r.getFlat()/(r.getMax()-r.getMin()))normalized=0;
            result=Math.max(result,Math.max(0,Math.min(1,normalized)));
        }
        return result;
    }
    synchronized boolean motion(MotionEvent event){
        InputDevice device=event.getDevice();
        if(!controller(device)||(event.getSource()&InputDevice.SOURCE_JOYSTICK)!=InputDevice.SOURCE_JOYSTICK)return false;
        if(event.getAction()==MotionEvent.ACTION_CANCEL){if(event.getDeviceId()==deviceId)clear();return true;}
        if(event.getAction()!=MotionEvent.ACTION_MOVE)return false;
        if(!active)return true;
        choose();
        float lx=stick(event,device,MotionEvent.AXIS_X),ly=stick(event,device,MotionEvent.AXIS_Y);
        boolean zr=range(device,MotionEvent.AXIS_Z,event.getSource())!=null&&range(device,MotionEvent.AXIS_RZ,event.getSource())!=null;
        float rx=stick(event,device,zr?MotionEvent.AXIS_Z:MotionEvent.AXIS_RX),ry=stick(event,device,zr?MotionEvent.AXIS_RZ:MotionEvent.AXIS_RY);
        float lt=trigger(event,device,MotionEvent.AXIS_LTRIGGER,MotionEvent.AXIS_BRAKE),rt=trigger(event,device,MotionEvent.AXIS_RTRIGGER,MotionEvent.AXIS_GAS);
        float hx=stick(event,device,MotionEvent.AXIS_HAT_X),hy=stick(event,device,MotionEvent.AXIS_HAT_Y);
        if(event.getDeviceId()!=deviceId){
            // Noise or stick drift from another device never switches the active controller.
            if(Math.hypot(lx,ly)>.35||Math.hypot(rx,ry)>.35||lt>.35||rt>.35||Math.abs(hx)>.5||Math.abs(hy)>.5)select(device);
            else return true;
        }
        if(lx!=axes[0]||ly!=axes[1]||rx!=axes[2]||ry!=axes[3]){axes[0]=lx;axes[1]=ly;axes[2]=rx;axes[3]=ry;dirty=true;}
        analog[LT]=lt;analog[RT]=rt;
        analog[LEFT]=hx<-.5f?1:0;analog[RIGHT]=hx>.5f?1:0;analog[UP]=hy<-.5f?1:0;analog[DOWN]=hy>.5f?1:0;
        combine(LT);combine(RT);combine(UP);combine(DOWN);combine(LEFT);combine(RIGHT);
        return true;
    }
    /** Cached string: no serialization or event-to-JavaScript spam on stationary frames. */
    @JavascriptInterface public synchronized String snapshot(){
        if(!active||deviceId<0)return "{\"connected\":false}";
        if(!dirty)return cached;
        try{
            JSONObject json=new JSONObject();
            json.put("connected",true);json.put("id",deviceId);json.put("name",name);
            JSONArray a=new JSONArray(),b=new JSONArray(),p=new JSONArray();
            for(float f:axes)a.put((double)f);
            for(float f:buttons)b.put((double)f);
            for(long n:presses)p.put(n);
            json.put("axes",a);json.put("buttons",b);json.put("presses",p);
            cached=json.toString();dirty=false;return cached;
        }catch(Exception e){return "{\"connected\":false}";}
    }
}
